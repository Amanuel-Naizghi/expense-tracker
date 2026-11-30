// Suppress automatic navigation while sign-up's temporary session is cleared.
let signingUp = false;

export function setSigningUp(value: boolean) {
  signingUp = value;
}

export function isSigningUp() {
  return signingUp;
}
