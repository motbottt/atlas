"""Package the static site for offline review in one file."""
from pathlib import Path
import base64

site = Path("docs")
page = (site / "index.html").read_text()
map_data = base64.b64encode((site / "states.svg").read_bytes()).decode()
css = (site / "style.css").read_text().replace(
    "states.svg", "data:image/svg+xml;base64," + map_data
)
page = page.replace('<link rel="stylesheet" href="style.css" />', f"<style>{css}</style>")
for script in ["data.js", "app.js"]:
    page = page.replace(
        f'<script src="{script}"></script>',
        "<script>" + (site / script).read_text() + "</script>",
    )
if 'src="' in page or 'href="style.css"' in page:
    raise ValueError("Unbundled assets")
Path("Atlas.html").write_text(page)
