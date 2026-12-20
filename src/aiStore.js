// Asistan sohbet geçmişi: bellekte tutulur, ekrandan çıkıp dönünce kaybolmaz (uygulama kapanınca sıfırlanır).
let messages = [];
const subs = new Set();

export const getMessages = () => messages;
export function setMessages(next) {
  messages = typeof next === 'function' ? next(messages) : next;
  subs.forEach((f) => f(messages));
}
export const reset = () => setMessages([]);
export function subscribe(f) {
  subs.add(f);
  return () => subs.delete(f);
}
