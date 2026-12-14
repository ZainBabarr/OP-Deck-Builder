// "My decks" without accounts: remember generated deck links in this browser.
const KEY = "myDecks";

export function loadMyDecks() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export function saveMyDeck(deck) {
  try {
    const decks = [deck, ...loadMyDecks().filter((d) => d.id !== deck.id)].slice(0, 50);
    localStorage.setItem(KEY, JSON.stringify(decks));
  } catch {
    // storage full or blocked: the share link still works
  }
}
