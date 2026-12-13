"use strict";

const foods = Object.fromEntries([
  ["lollipop", "sweet", "It is sweet and comes on a stick."],
  ["green olive", "bitter", "It is small, green, and has a stone inside."],
  ["popcorn", "salty", "These fluffy pieces come from corn that pops when it gets hot."],
  ["cocoa", "bitter", "This brown powder is used to make chocolate."],
  ["crisps", "salty", "These thin, crunchy slices are made from potatoes."],
  ["biscuit", "sweet", "It is small, baked, and sweet."],
  ["lemon", "sour", "It is a yellow fruit that tastes sour."],
  ["vinegar", "sour", "This sour liquid is often used in salad dressing."],
  ["burgers", "", "They have round buns with a filling inside."],
  ["cereal", "", "You can eat it in a bowl with milk for breakfast."],
  ["pizza", "", "It has a flat crust and toppings like tomato and cheese."],
  ["rice", "", "These small white grains can go with fish."],
  ["eggs", "", "They have shells and come from hens."],
  ["toast", "", "It is bread that has been made brown and crunchy."],
  ["sandwiches", "", "They have a filling between slices of bread."],
  ["fish", "", "This food comes from an animal that swims."],
].map(([word, taste, clue]) => [word, { taste, clue, image: word.replaceAll(" ", "-") }]));

const foodWords = Object.keys(foods);
const tasteWords = foodWords.filter(word => foods[word].taste);
const mealWords = foodWords.filter(word => !foods[word].taste);
const tastes = ["sweet", "sour", "salty", "bitter"];

const modes = {
  mixed: { name: "Mixed test", count: 16 },
  picture: { name: "Picture Quiz", count: 16, color: "peach", description: "Match each picture to its food word." },
  mix: { name: "Mix the Letters", count: 16, color: "purple", description: "Tap letters in the right order." },
  guess: { name: "Guess the Word", count: 16, color: "green", description: "Find the word one letter at a time." },
  spell: { name: "Write the Word", count: 16, color: "blue", description: "Look at the picture and spell it." },
  listen: { name: "Listen & Spell", count: foodWords.length, color: "mint", description: "Hear a food word and type it." },
  taste: { name: "Taste Test", count: 12, color: "pink", description: "Sweet, sour, salty or bitter?" },
  meal: { name: "Meal Talk", count: 9, color: "gold", description: "Ask and answer questions about meals." },
};

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function scramble(items) {
  const mixed = shuffle(items);
  if (mixed.join(" ") === items.join(" ")) {
    mixed.push(mixed.shift());
  }
  return mixed;
}

function wordQuestion(type, word, excludedChoices = []) {
  const question = { type, word, answer: type === "taste" ? foods[word].taste : word };
  if (type === "picture") {
    const group = foods[word].taste ? tasteWords : mealWords;
    const choices = group.filter(other => other !== word && !excludedChoices.includes(other));
    question.options = shuffle([word, ...shuffle(choices).slice(0, 3)]);
  }
  if (type === "taste") question.options = tastes;
  if (type === "mix") question.tiles = scramble([...word.replaceAll(" ", "")]);
  return question;
}

const menu = [
  { person: "Mia", pronoun: "She", meal: "breakfast", food: "toast", others: ["cereal", "eggs"] },
  { person: "Leo", pronoun: "He", meal: "lunch", food: "sandwiches", others: ["burgers", "rice"] },
  { person: "Sam", pronoun: "He", meal: "dinner", food: "fish", others: ["pizza", "rice"] },
];

function mealQuestion(type, entry) {
  const { person, pronoun, meal, food, others } = entry;
  const question = { type, person, pronoun, meal, word: food };
  if (type === "ask") {
    question.answer = `What food does ${person} like for ${meal}?`;
    question.tiles = scramble(question.answer.split(" "));
  } else {
    question.answer = `${pronoun} likes ${food} for ${meal}.`;
  }
  if (type === "meal") {
    question.options = shuffle([food, ...others]).map(option => `${pronoun} likes ${option}.`);
    question.choice = `${pronoun} likes ${food}.`;
  }
  return question;
}

function ownQuestion(meal, options) {
  return { type: "own", meal, options };
}

function preferenceQuestion() {
  return {
    type: "preference",
    person: "Mia",
    word: "burgers",
    answer: "No, I don’t.",
    options: ["Yes, I do.", "No, I don’t."],
  };
}

function mealRound() {
  return [
    mealQuestion("meal", menu[0]),
    mealQuestion("meal", menu[1]),
    mealQuestion("ask", menu[0]),
    mealQuestion("ask", menu[2]),
    mealQuestion("reply", menu[1]),
    preferenceQuestion(),
    ownQuestion("breakfast", ["toast", "eggs", "cereal"]),
    ownQuestion("lunch", ["sandwiches", "burgers", "rice"]),
    ownQuestion("dinner", ["pizza", "fish", "rice"]),
  ];
}

function mixedRound() {
  const snack = shuffle(tasteWords);
  const meal = shuffle(mealWords);
  return [
    wordQuestion("picture", snack[0], [snack[2], snack[4]]),
    wordQuestion("mix", meal[0]),
    wordQuestion("listen", meal[1]),
    wordQuestion("guess", snack[1]),
    wordQuestion("taste", snack[5]),
    wordQuestion("picture", meal[2]),
    mealQuestion("meal", menu[0]),
    wordQuestion("listen", snack[2]),
    wordQuestion("spell", meal[3]),
    wordQuestion("taste", snack[6]),
    wordQuestion("guess", snack[3]),
    mealQuestion("ask", menu[1]),
    wordQuestion("listen", snack[4]),
    wordQuestion("mix", meal[4]),
    mealQuestion("reply", menu[2]),
    ownQuestion("dinner", ["pizza", "fish", "rice"]),
  ];
}

function tasteRound() {
  const oddOnes = [
    { taste: "sweet", answer: "cheese", others: ["ice cream", "lollipop"] },
    { taste: "sour", answer: "biscuit", others: ["vinegar", "lemon"] },
    { taste: "salty", answer: "jam", others: ["crisps", "popcorn"] },
    { taste: "bitter", answer: "cola", others: ["green olive", "cocoa"] },
  ];
  return [
    ...shuffle(tasteWords).map(word => wordQuestion("taste", word)),
    ...shuffle(oddOnes).map(({ taste, answer, others }) => ({
      type: "odd", taste, answer, options: shuffle([answer, ...others]),
    })),
  ];
}

function makeRound(mode) {
  if (mode === "mixed") return mixedRound();
  if (mode === "meal") return mealRound();
  if (mode === "taste") return tasteRound();
  return shuffle(foodWords).map(word => wordQuestion(mode, word));
}
