# Shop page: how to change products, prices and photos

The Shop page (jaypeesports.in/shop.html) reads every product from one
spreadsheet: **`website/data/shop.csv`**. Whatever is in that file is what
customers see. The home page takes its names, prices and photos from the same file. Customers pick items, then send the order to WhatsApp
**+91 91551 42770**. You confirm the price, stock and delivery in the chat.

## Editing the spreadsheet

1. On github.com, open `website/data/shop.csv` and click the **pencil (Edit)** icon.
   Or download the file, edit it in Excel and upload it back. If Excel asks, choose **Keep CSV format**.
2. Make your changes. **Keep the top header row exactly as it is.**
3. Click **Commit changes**. The website updates in about a minute.

## The columns

| Column | What to put |
|---|---|
| **Category** | The filter button the product appears under, e.g. `Football`. A new category name creates a new button automatically. |
| **Item Name** | The product name customers see. |
| **Brand** | e.g. `Nivia`. Optional. |
| **Price (INR)** | Your selling price, numbers only: `650`, not `₹650`. |
| **MRP (INR)** | Optional. If it is higher than the price, the page shows it crossed out with the "% off". |
| **Sizes** | Optional. Separate sizes with `\|`, e.g. `S\|M\|L\|XL\|XXL`. Customers must pick one. |
| **Description** | One or two short sentences. |
| **Image File** | Optional photo file name, e.g. `nivia-football.jpg` (see below). |
| **In Stock** | `Yes`, or `No` to show "Out of stock" with an "Ask on WhatsApp" button. |
| **Tag** | Optional small label on the photo, e.g. `Best seller`, `New`, `Sale`. |

- **Add a product:** add a new row.
- **Remove a product:** delete its row.
- **Change the order:** move rows. The top rows show first under "Featured".

## Adding product photos

1. Go to `website/assets/products/` on GitHub and choose **Add file → Upload files**. Use JPG, PNG or WebP, about 1000 px wide, and simple file names like `nivia-football.jpg`.
2. Type that exact file name into the product's **Image File** cell.

Use a square photo on a plain light background. Until a product has a photo, the site shows a grey line drawing marked "Drawing".

## The products on the home page

The home page features eight items. They are listed by exact Item Name at the top of
`website/home.js` (`PICKS` for sportswear, `GEAR` for equipment). If you rename one of those
items in the spreadsheet, change it there too. If an item is deleted, out of stock or has no
price, the home page shows the next in-stock item instead.

## Sharing links to a category

You can share a link that opens one category directly:
- `jaypeesports.in/shop.html?c=Football`
- `jaypeesports.in/shop.html?c=Sportswear`
- `jaypeesports.in/shop.html?c=Cricket`
- `jaypeesports.in/shop.html#order` opens the customer's saved order

Use the category name exactly as it appears in the spreadsheet.
