CareFor website: how to change it

store.json         shop name, owner, address, phone, timings, licence, pharmacist
medicines.csv      medicines, pack, MRP, quantity (open in Excel, save as CSV)
hindi-names.json   Hindi name for each medicine id
build.js           makes all the pages

After a change, open a terminal in this folder and run:  node build.js
(Node.js is needed, free from nodejs.org.) The pages in the "website" folder are rewritten.
Change the text and photos through build.js, not in the .html files, because each build replaces those.

Before a real shop goes live, in store.json:
1. Fill every real detail: licence, GSTIN, pharmacist, address, timings, email.
2. "phone": "+919999999999" style, and "whatsapp": "919999999999" style (no plus sign).
   Also update "phoneDisplay".
3. "siteUrl": the web address, for example "https://example.com"
4. "demo": false. This removes the demo notes and lets Google list the site.

Page titles, descriptions and some headings mention CareFor and Jewar by name.
For another shop, replace those words in build.js and website/app.js, and change
the photos in website/img and the logo.

Fonts: Anek Latin and Anek Devanagari, free under the SIL Open Font License.
