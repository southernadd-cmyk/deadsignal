import { expect, test } from 'vitest';
import { keyboardEnabled } from '../../src/access/keyboard';

function request(search:string,path='/switch/',origin='https://games.example',embedded=true):Window {
  const win={location:{search,origin:'https://games.example'},parent:{location:{pathname:path,origin}}};
  if(!embedded)win.parent=win as unknown as typeof win.parent;
  return win as unknown as Window;
}

test('native mode accepts only an unambiguous request from the same-origin Switch Hub',()=>{
  expect(keyboardEnabled(request('?hubKeyboard=1'))).toBe(true);
  expect(keyboardEnabled(request('?hubKeyboard=1','/switch/index.html'))).toBe(true);
  expect(keyboardEnabled(request(''))).toBe(false);
  expect(keyboardEnabled(request('?hubKeyboard=0'))).toBe(false);
  expect(keyboardEnabled(request('?hubKeyboard=1&hubKeyboard=1'))).toBe(false);
  expect(keyboardEnabled(request('?hubKeyboard=1','/bennyshub/'))).toBe(false);
  expect(keyboardEnabled(request('?hubKeyboard=1','/switch/','https://other.example'))).toBe(false);
  expect(keyboardEnabled(request('?hubKeyboard=1','/switch/','https://games.example',false))).toBe(false);
  const crossOrigin=request('?hubKeyboard=1');
  Object.defineProperty(crossOrigin,'parent',{get(){throw new Error('Cross-origin parent')}});
  expect(keyboardEnabled(crossOrigin)).toBe(false);
});
