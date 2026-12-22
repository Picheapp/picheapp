export function hasWallet() {
  const e = process.env;
  return Boolean(
    e.APPLE_TEAM_ID && e.CARD_PASS_ID && e.CARD_CERT_BASE64 && e.CARD_KEY_BASE64 && e.CARD_WWDR_BASE64,
  );
}
