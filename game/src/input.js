const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
const FORMS = { Digit1: 'balanced', Digit2: 'highPress', Digit3: 'counter' };

export class InputController {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.keys = new Set();
    this.mouseScreen = { x: 640, y: 360 };
    this.mouseWorld = { x: 0, y: 0 };
    this.mouseActive = false;
    this.lastMouseMoveMs = 0;
    this.shootHeld = this.passHeld = this.teamPressHeld = false;
    this.shootCharge = this.passCharge = 0;
    this._resetPulses();
    this._bound = {
      keyDown: (e) => this._onKeyDown(e),
      keyUp: (e) => this._onKeyUp(e),
      mouseMove: (e) => this._updateMouseCoords(e),
      mouseDown: (e) => this._onMouseDown(e),
      mouseUp: (e) => this._onMouseUp(e),
      contextMenu: (e) => e.preventDefault(),
      blur: () => this._onBlur(),
    };
  }
  _resetPulses() {
    this.shootJustPressed = this.shootReleased = this.passJustPressed = this.passReleased = false;
    this.switchRequested = this.pauseRequested = this.muteRequested = this.rematchRequested = this.confirmRequested = false;
    this.shootReleaseCharge = this.passReleaseCharge = 0;
    this.formationRequest = null;
  }
  _listen(m) {
    const b = this._bound;
    window[m]('keydown', b.keyDown); window[m]('keyup', b.keyUp); window[m]('blur', b.blur);
    if (this.canvas) {
      this.canvas[m]('mousemove', b.mouseMove); this.canvas[m]('mousedown', b.mouseDown);
      window[m]('mouseup', b.mouseUp); this.canvas[m]('contextmenu', b.contextMenu);
    }
  }
  attach() { this._listen('addEventListener'); }
  detach() { this._listen('removeEventListener'); }
  _onBlur() {
    this.keys.clear();
    this.shootHeld = this.passHeld = this.teamPressHeld = false;
    this.shootCharge = this.passCharge = 0;
  }
  _startHold(k, force) {
    const held = `${k}Held`;
    if (force || !this[held]) { this[held] = true; this[`${k}Charge`] = 0; this[`${k}JustPressed`] = true; }
  }
  _endHold(k) {
    const held = `${k}Held`;
    if (!this[held]) return;
    this[held] = false; this[`${k}Released`] = true;
    this[`${k}ReleaseCharge`] = this[`${k}Charge`]; this[`${k}Charge`] = 0;
  }
  _onKeyDown(e) {
    const c = e.code;
    if (PREVENT.has(c)) e.preventDefault();
    if (this.keys.has(c)) return;
    this.keys.add(c);
    if (c === 'Space' || c === 'KeyJ') { this._startHold('shoot'); if (c === 'Space') this.confirmRequested = true; }
    else if (c === 'KeyE' || c === 'KeyK') this._startHold('pass');
    else if (c === 'KeyF' || c === 'KeyC') this.teamPressHeld = true;
    else if (c === 'KeyQ' || c === 'Tab') this.switchRequested = true;
    else if (FORMS[c]) this.formationRequest = FORMS[c];
    else if (c === 'KeyP' || c === 'Escape') this.pauseRequested = true;
    else if (c === 'KeyM') this.muteRequested = true;
    else if (c === 'KeyR') this.rematchRequested = true;
    else if (c === 'Enter') this.confirmRequested = true;
  }
  _onKeyUp(e) {
    const c = e.code;
    this.keys.delete(c);
    if (c === 'Space' || c === 'KeyJ') this._endHold('shoot');
    else if (c === 'KeyE' || c === 'KeyK') this._endHold('pass');
    else if (c === 'KeyF' || c === 'KeyC') this.teamPressHeld = this.keys.has('KeyF') || this.keys.has('KeyC');
  }
  _updateMouseCoords(e) {
    if (!this.canvas) return;
    const r = this.canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const sx = ((e.clientX - r.left) / r.width) * 1280, sy = ((e.clientY - r.top) / r.height) * 720;
    this.mouseScreen.x = sx; this.mouseScreen.y = sy;
    this.mouseActive = true; this.lastMouseMoveMs = performance.now();
    if (this.camera) this.mouseWorld = this.camera.screenToWorld(sx, sy);
  }
  _onMouseDown(e) {
    this._updateMouseCoords(e);
    if (e.button === 0) this._startHold('shoot', true);
    else if (e.button === 2) { e.preventDefault(); this._startHold('pass', true); }
  }
  _onMouseUp(e) {
    if (e.button === 0) this._endHold('shoot');
    else if (e.button === 2) this._endHold('pass');
  }
  step(dt) {
    if (this.shootHeld) this.shootCharge = Math.min(1, this.shootCharge + dt * 1.48);
    if (this.passHeld) this.passCharge = Math.min(1, this.passCharge + dt * 1.65);
    if (this.camera && this.mouseActive) this.mouseWorld = this.camera.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
  }
  getMoveVector() {
    const k = this.keys;
    let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let my = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 0) { mx /= len; my /= len; }
    return { x: mx, y: my, active: len > 0 };
  }
  isSprinting() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }
  consumeFrame() {
    const m = this.getMoveVector();
    const state = {
      moveX: m.x, moveY: m.y, moveActive: m.active, sprint: this.isSprinting(),
      mouseActive: this.mouseActive, mouseWorldX: this.mouseWorld.x, mouseWorldY: this.mouseWorld.y,
      shootHeld: this.shootHeld, shootCharge: this.shootCharge, shootJustPressed: this.shootJustPressed,
      shootReleased: this.shootReleased, shootReleaseCharge: this.shootReleaseCharge,
      passHeld: this.passHeld, passCharge: this.passCharge, passJustPressed: this.passJustPressed,
      passReleased: this.passReleased, passReleaseCharge: this.passReleaseCharge,
      teamPress: this.teamPressHeld, switchRequested: this.switchRequested,
      formationRequest: this.formationRequest, pauseRequested: this.pauseRequested,
      muteRequested: this.muteRequested, rematchRequested: this.rematchRequested,
      confirmRequested: this.confirmRequested,
    };
    this._resetPulses();
    return state;
  }
}

export function createNeutralInput() {
  return {
    moveX: 0, moveY: 0, moveActive: false, sprint: false,
    mouseActive: false, mouseWorldX: 0, mouseWorldY: 0,
    shootHeld: false, shootCharge: 0, shootJustPressed: false, shootReleased: false, shootReleaseCharge: 0,
    passHeld: false, passCharge: 0, passJustPressed: false, passReleased: false, passReleaseCharge: 0,
    teamPress: false, switchRequested: false, formationRequest: null,
    pauseRequested: false, muteRequested: false, rematchRequested: false, confirmRequested: false,
  };
}
