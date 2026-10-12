# Dear Basket Import

Internal import dashboard for grocery products and variants.

## Run

```powershell
cd "D:\part\Dear-Basket Import"
npm install
copy .env.example .env
npm start
```

Open:

```text
http://localhost:4310
```

## Flow

1. Load the single-sheet Excel template.
2. Review parsed products and variants.
3. Click `Check Existing`.
4. Click `Research Images`.
5. Select one main image for every variant.
6. Click `Import Selected`.

The tool accepts `DearBasket_Grocery_Single_Sheet_Product_Import_Template - Copy.xlsx` and converts it internally into the full import shape used by the backend APIs.

The tool calls the same backend endpoints used by the app:

- `GET Products_new`
- `POST Products_new`
- `POST ProductVariant`
- `POST ProductImages`
- `POST ProductAttributes`
- `POST FileUpload`

## Important

Image search uses public search result pages. It is useful for internal preparation but can be blocked or return imperfect results. Always review selected images before import.
