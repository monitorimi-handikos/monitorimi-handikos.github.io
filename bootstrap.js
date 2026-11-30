import("./app.js").catch((error) => {
  console.error(error);
  const root = document.getElementById("root");
  root.replaceChildren();
  const message = document.createElement("p");
  message.className = "initial";
  message.textContent =
    "Platforma nuk u ngarkua. Kontrolloni lidhjen me internetin dhe rifreskoni faqen.";
  root.append(message);
});
