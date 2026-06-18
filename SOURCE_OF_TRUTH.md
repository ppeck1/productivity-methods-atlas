# Source Of Truth Contract

## Layer hierarchy

```text
Tier 0: Preserved source artifact
Tier 1: JSON data files in /data
Tier 2: MethodCards in /cards
Tier 3: Markdown doctrine in /docs
Tier 4: Generated HTML demo at /index.html
```

## Practical rule

- Edit JSON for structured method records.
- Edit Markdown for explanatory doctrine.
- Edit MethodCards for portable records.
- Regenerate the HTML demo from source data.
- Do not hand-patch generated HTML unless the patch is backported to source.

## No context loss rule

The generated demo is public presentation output. The source records remain the durable revision surface.
