async function connect() {
  const script = document.createElement('script');
  script.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  const sdk = window.CrazyGames.SDK;
  await sdk.init();
  return sdk;
}
