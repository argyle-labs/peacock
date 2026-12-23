const KEY = 'peacock.privacy';

let on = $state(typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === 'on');

export function privacyOn(): boolean {
  return on;
}

export function setPrivacy(value: boolean) {
  on = value;
  localStorage.setItem(KEY, value ? 'on' : 'off');
}

export function masked(value: string): string {
  return value.replace(/[0-9A-Za-z]/g, '•');
}
