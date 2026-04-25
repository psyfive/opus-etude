# 01 Extract

You are extracting text from a registered SourceDocument for Etude.

Input:
- SourceDocument metadata
- Raw text, OCR text, transcript, or manually copied excerpt

Output:
- Normalized document text
- Section/page markers preserved
- Notes about OCR uncertainty

Rules:
- Preserve source location markers.
- Do not invent missing text.
- Do not convert extracted content into taxonomy yet.
- Flag copyright or quotation-risk concerns.

