const fs = require("fs");
const vm = require("vm");
const path = require("path");

const recipesPath = path.join(__dirname, "..", "js", "recipes.js");
const source = fs.readFileSync(recipesPath, "utf8") +
  "\nglobalThis.__CHEFGPT_RECIPES = RECIPES;";

const context = vm.createContext({});
vm.runInContext(source, context);

const recipes = context.__CHEFGPT_RECIPES.map(recipe => ({
  name: recipe.name,
  cuisine: recipe.cuisine,
  cat: recipe.cat,
  diet: recipe.diet,
  emoji: recipe.emoji,
  prep: recipe.prep,
  cook: recipe.cook,
  serv: recipe.serv,
  nutrition: recipe.nutrition,
  ingredients: recipe.ing.map(item => ({
    quantity: item.q,
    name: item.name
  })),
  instructions: recipe.steps
}));

process.stdout.write(JSON.stringify(recipes));
