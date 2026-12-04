# ChefGPT – Recipe Generator

A fully offline recipe website. Type the ingredients you have and ChefGPT ranks 32 built-in recipes by how many of the ingredients you already own. No backend, database, login, build step or API keys.

## Run it
Unzip and open `index.html` in a modern browser (Chrome, Edge, Firefox, Safari). Nothing to install.

## Features
- Ingredient search with chips, autocomplete and match percentage per recipe (salt, pepper, oil and water are ignored)
- 32 recipes with quantities, prep time, cook time, servings, calories, protein, carbs, fat and step-by-step method
- Filters: cuisine, meal category (breakfast, lunch, dinner, snack, dessert, drinks), vegetarian / vegan / non-veg; text search; sorting
- Surprise-me random recipe (respects current filters)
- Favorites and shopping list (add missing or all ingredients, check off, delete, print), both saved in LocalStorage
- Servings scaler that rescales ingredient quantities
- Cooking timer with presets, custom time, sound alert and a one-click timer from any recipe
- Voice input for ingredients (Web Speech API) and read-aloud of recipes (speech synthesis)
- Print a recipe or the shopping list (clean print layout)
- Dark and light mode, remembered between visits; responsive from phone to desktop

## Files
```
index.html     page structure
css/style.css  theme, layout, animations, print styles
js/recipes.js  recipe data (add your own with the R(...) helper)
js/app.js      all behavior
```

## Notes
- Voice input needs a browser with speech recognition (Chrome/Edge) and microphone permission; it usually requires `https://` or `localhost` or a file opened locally. Text input works everywhere.
- Recipe "images" are emoji on generated gradients, so the app works with no internet.
- Nutrition values are estimates per serving.

## Add a recipe
Append a line to `RECIPES` in `js/recipes.js`:
`R(name, cuisine, category, 'veg'|'vegan'|'non', emoji, prepMin, cookMin, servings, [kcal, protein, carbs, fat], '200 g~pasta;1~egg', 'Step one|Step two')`
