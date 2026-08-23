import io
import re
from typing import Any
import pandas as pd

COLUMN_KEYWORDS = {
    "comment": [
        "comment", "feedback", "response", "submission", "remarks", "suggestion",
        "opinion", "view", "text", "statement", "grievance", "query", "review",
        "content", "body", "input", "description", "details", "message", "note", "recommendation"
    ],
    "section": [
        "section", "clause", "provision", "chapter", "part", "rule", "article",
        "topic", "category", "subject"
    ],
    "subsection": [
        "subsection", "sub_section", "subclause", "sub_clause", "para", "subpara", "sub_part"
    ],
    "stakeholder": [
        "stakeholder", "respondent", "category", "organization", "organisation",
        "user_type", "entity", "source", "author", "submitter", "group", "type",
        "profession", "role"
    ],
    "version": [
        "version", "draft", "revision", "iteration", "ver", "release", "doc_version"
    ],
}

def _clean_header(header: str) -> str:
    """Normalize headers: lowercase, trim whitespace, replace punctuation/spaces with underscore."""
    if not isinstance(header, str):
        return ""
    h = header.lower().strip().replace("\ufeff", "")
    h = re.sub(r'[^a-z0-9]', '_', h)
    return re.sub(r'_+', '_', h).strip("_")

def _normalize_columns(df: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    warnings = []
    # Drop unnamed columns that are entirely NaN
    unnamed_cols = [c for c in df.columns if str(c).startswith("Unnamed:") and df[c].isna().all()]
    if unnamed_cols:
        df = df.drop(columns=unnamed_cols)

    col_map = {}
    normalized_headers = {c: _clean_header(str(c)) for c in df.columns}

    # Step 1: Exact and Substring Keyword Matching
    for canonical, keywords in COLUMN_KEYWORDS.items():
        found = []
        for orig_col, norm_col in normalized_headers.items():
            if orig_col in col_map:
                continue
            if norm_col in keywords:
                found.append(orig_col)
            elif any(kw in norm_col for kw in keywords):
                found.append(orig_col)

        if len(found) >= 1:
            col_map[found[0]] = canonical

    # Step 2: Intelligent Fallback for Comment Column if no header matched
    if "comment" not in col_map.values():
        candidate_cols = [c for c in df.columns if c not in col_map]
        if candidate_cols:
            def avg_len(col):
                series = df[col].dropna().astype(str)
                return series.map(len).mean() if len(series) > 0 else 0
            best_col = max(candidate_cols, key=avg_len)
            if avg_len(best_col) >= 4:
                col_map[best_col] = "comment"
                warnings.append(f"Auto-detected column '{best_col}' as comments based on text content.")

    return df.rename(columns=col_map), warnings

def _normalize_version(val: Any) -> str:
    if pd.isna(val) or not str(val).strip():
        return "Unspecified"
    
    v = str(val).strip().lower()
    if v == "nan" or not v:
        return "Unspecified"
        
    # Extract number if possible: "Draft 1", "v1", "Version 1", "1" -> "v1.0"
    match = re.search(r'(\d+(?:\.\d+)?)', v)
    if match:
        num = match.group(1)
        if "." not in num:
            num += ".0"
        return f"v{num}"
    
    return str(val).strip()

def _clean(val) -> str:
    if val is None or pd.isna(val):
        return ""
    s = str(val).strip()
    return s if s.lower() != "nan" else ""

def _sniff_delimiter(sample_bytes: bytes) -> str:
    """Detect delimiter by counting commas, semicolons, tabs, and pipes in the first line."""
    try:
        sample_str = sample_bytes[:2048].decode('utf-8', errors='ignore')
        first_line = sample_str.split('\n')[0] if '\n' in sample_str else sample_str
        counts = {
            ',': first_line.count(','),
            ';': first_line.count(';'),
            '\t': first_line.count('\t'),
            '|': first_line.count('|'),
        }
        best = max(counts, key=counts.get)
        return best if counts[best] > 0 else ','
    except Exception:
        return ','

def parse_csv(file_content: bytes, max_rows: int = 15000) -> dict[str, Any]:
    row_errors: list[dict[str, Any]] = []
    warnings: list[str] = []
    
    if not file_content or len(file_content.strip()) == 0:
        return {"valid": False, "errors": ["Empty file"], "warnings": [], "rows": []}

    if len(file_content) > 25 * 1024 * 1024:
        return {"valid": False, "errors": ["File exceeds 25MB limit"], "warnings": [], "rows": []}

    delim = _sniff_delimiter(file_content)
    df = None
    encodings_to_try = ["utf-8-sig", "utf-8", "utf-16", "utf-16le", "latin-1", "cp1252"]

    for enc in encodings_to_try:
        try:
            df = pd.read_csv(io.BytesIO(file_content), skip_blank_lines=True, encoding=enc, sep=delim)
            if df is not None and not df.empty:
                break
        except Exception:
            try:
                # Fallback to standard comma separated
                df = pd.read_csv(io.BytesIO(file_content), skip_blank_lines=True, encoding=enc, sep=',')
                if df is not None and not df.empty:
                    break
            except Exception:
                continue

    if df is None or df.empty:
        return {
            "valid": False,
            "errors": ["Unable to parse CSV. Please ensure the file contains valid rows and columns."],
            "warnings": [],
            "rows": []
        }

    # Drop entirely empty rows
    df.dropna(how='all', inplace=True)
    
    if df.empty:
        return {"valid": False, "errors": ["CSV contains no usable rows"], "warnings": [], "rows": []}

    if len(df) > max_rows:
        return {"valid": False, "errors": [f"CSV exceeds {max_rows} row limit"], "warnings": [], "rows": []}

    df, map_warnings = _normalize_columns(df)
    warnings.extend(map_warnings)
    
    if "comment" not in df.columns:
        return {
            "valid": False, 
            "errors": [
                f"Unable to identify the comment column. "
                f"Detected columns: {list(df.columns)}. "
                "Required: a column representing stakeholder comments (e.g., 'comment', 'feedback')."
            ],
            "warnings": warnings,
            "rows": []
        }

    valid_rows: list[dict[str, Any]] = []
    filtered_count = 0
    failed_count = 0

    for i, (_, row) in enumerate(df.iterrows(), start=2):
        row_num = i
        try:
            raw_comment = row.get("comment", "")
            if pd.isna(raw_comment):
                filtered_count += 1
                row_errors.append({"row_number": row_num, "status": "FILTERED", "reason": "Empty comment"})
                continue

            comment = str(raw_comment).strip()
            if not comment or comment.lower() in ("nan", "null", "none", "n/a", "#n/a", "undefined", "-", "."):
                filtered_count += 1
                row_errors.append({"row_number": row_num, "status": "FILTERED", "reason": "Empty comment"})
                continue
                
            version = _normalize_version(row.get("version"))
            section = _clean(row.get("section")) or "General"
            subsection = _clean(row.get("subsection"))
            stakeholder = _clean(row.get("stakeholder")) or "General Public"
            
            valid_rows.append({
                "comment": comment,
                "section": section,
                "subsection": subsection if subsection else None,
                "stakeholder": stakeholder,
                "version": version,
                "row_number": row_num
            })
        except Exception as e:
            failed_count += 1
            row_errors.append({"row_number": row_num, "status": "FAILED", "reason": f"Malformed row: {str(e)}"})

    total_rows = len(df)
    processed_rows = len(valid_rows)
    
    return {
        "valid": processed_rows > 0,
        "errors": [e["reason"] for e in row_errors if e["status"] == "FAILED"][:20],
        "warnings": warnings,
        "rows": valid_rows,
        "row_errors": row_errors,
        "rows_total": total_rows,
        "rows_processed": processed_rows,
        "rows_filtered": filtered_count,
        "rows_failed": failed_count,
    }
