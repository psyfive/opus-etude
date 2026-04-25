# 02 Normalize

Turn extracted source text into clean, chunkable corpus text.

Output fields:
- `sourceId`
- `normalizedSections`
- `detectedTopics`
- `normalizationNotes`

Rules:
- Keep page, section, timestamp, or location references.
- Correct obvious OCR noise only when confidence is high.
- Mark uncertain repairs with a note.
- Do not add teaching advice that is not grounded in the source.

