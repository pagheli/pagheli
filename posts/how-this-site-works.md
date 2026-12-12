Each post is one Markdown file in the `posts/` folder plus one entry in `data/posts.json`. The entry holds the title, date, summary and tags; the file holds the body.

## Formatting

Headings, **bold**, *italic*, [links](https://github.com/Orange-OpenSource/ns3-iboran), lists and code all work.

- Short lists render with the site's spacing.
- Images go in `assets/` and are referenced as `![alt text](/assets/figure.png)`, with the leading slash.

```python
import numpy as np
x = np.random.randn(1000)
print(x.mean())
```

> Block quotes are useful for pulling out a key result.

## Posts hosted elsewhere

To list an article published on another site, give the entry a `url` instead of a `file`. The card then links straight to it.
