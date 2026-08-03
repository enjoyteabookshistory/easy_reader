import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

const zip = new JSZip();
zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

zip.file(
  'META-INF/container.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
);

zip.file(
  'OEBPS/content.opf',
  `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">easy-reader-test-001</dc:identifier>
    <dc:title>測試之書</dc:title>
    <dc:creator>Easy Reader</dc:creator>
    <dc:language>zh-TW</dc:language>
    <meta property="dcterms:modified">2026-07-31T00:00:00Z</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="c1"/>
    <itemref idref="c2"/>
  </spine>
</package>`
);

zip.file(
  'OEBPS/nav.xhtml',
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>目錄</title></head>
<body>
<nav epub:type="toc">
  <ol>
    <li><a href="ch1.xhtml">第一章</a></li>
    <li><a href="ch2.xhtml">第二章</a></li>
  </ol>
</nav>
</body>
</html>`
);

const chapter = (title, text) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${title}</title></head>
<body>
<h1>${title}</h1>
${`<p>${text}</p>`.repeat(60)}
</body>
</html>`;

zip.file('OEBPS/ch1.xhtml', chapter('第一章', '這是 Easy Reader 的測試內容，用來驗證 EPUB 解析與渲染。'));
zip.file('OEBPS/ch2.xhtml', chapter('第二章', '第二章的測試段落，確認翻頁與進度計算正常運作。'));

const buf = await zip.generateAsync({ type: 'nodebuffer', mimeType: 'application/epub+zip' });
const out = fileURLToPath(new URL('./test.epub', import.meta.url));
writeFileSync(out, buf);
console.log('created:', out, buf.length, 'bytes');
