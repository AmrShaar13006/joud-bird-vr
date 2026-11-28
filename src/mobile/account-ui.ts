// The account screens of the phone game: sign-up, sign-in, profile, name, account, passcode,
// delete. Plain working screens in today's style (phase 5 restyles them). Arabic, RTL, Latin
// digits; emails and passcodes are typed left to right. Reads what main.ts hands it and calls
// back; it never talks to the server itself.

import './account.css';
import { ACCOUNT_SCREENS, type AccountScreen, type Me, type NameChoice, type Profile, type ProfileDraft, type ProfileLists } from './account';
import { completeProfile, emailError, majorsOf, passcodeError } from './account-check';
import { A } from './account-strings';
import { M } from './strings';


export interface AccountHandlers {
  onSignUp(email: string, passcode: string): void;
  onSignIn(email: string, passcode: string): void;
  onSaveProfile(p: Profile): void;
  onPickName(c: NameChoice): void;
  onMoreNames(): void;
  onChangeName(): void;
  onEditProfile(): void;
  onChangePasscode(current: string, next: string): void;
  onSignOut(force: boolean): void;
  onDelete(passcode: string): void;
  /** Links between screens (sign-up ↔ sign-in, account → passcode or delete). */
  onOpen(screen: AccountScreen): void;
  onBack(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};
const text = (id: string, value: string) => {
  $(id).textContent = value;
};

/** A line that mentions the club's address: a mail link, whole and left to right. */
function withEmail(el: HTMLElement, line: string): HTMLElement {
  const [before, ...after] = line.split(A.contactEmail);
  if (after.length === 0) {
    el.textContent = line;
    return el;
  }
  const email = document.createElement('a');
  email.className = 'email';
  email.dir = 'ltr';
  email.href = `mailto:${A.contactEmail}`;
  email.textContent = A.contactEmail;
  el.replaceChildren(before, email, after.join(A.contactEmail));
  return el;
}

/** A row of buttons where one is chosen (aria-pressed). */
function choices<T>(box: HTMLElement, items: { value: T; label: string }[], chosen: T | null, pick: (v: T) => void): void {
  box.replaceChildren(
    ...items.map((it) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = it.label; // text, never HTML
      b.setAttribute('aria-pressed', String(it.value === chosen));
      b.addEventListener('click', () => pick(it.value));
      return b;
    }),
  );
}

export class AccountUi {
  private readonly sections = new Map<AccountScreen, HTMLElement>();
  private shown: AccountScreen | null = null;
  private lists: ProfileLists | null = null;
  private draft: ProfileDraft = { college: null, major: null, interlink: null, gender: null };

  constructor(private readonly h: AccountHandlers, private readonly now: () => number = Date.now) {
    for (const s of ACCOUNT_SCREENS) this.sections.set(s, $(s));

    // sign-up
    text('signup-title', A.signUpTitle);
    text('signup-email-label', A.emailLabel);
    $<HTMLInputElement>('signup-email').placeholder = A.emailPlaceholder;
    text('signup-pass-label', A.passcodeLabel);
    text('signup-warn', A.passcodeWarn);
    withEmail($('signup-privacy'), A.privacy(A.contactEmail));
    text('signup-details-sum', A.details);
    $('signup-details-text').replaceChildren(
      ...A.privacyFull(A.contactEmail).map((line) => withEmail(document.createElement('p'), line)),
    );
    text('signup-submit', A.createAccount);
    text('signup-to-signin', A.toSignIn);
    text('signup-back', M.back);
    this.liveErrors('signup-email', 'signup-email-err', (v, final) => emailError(v, this.now(), final));
    this.liveErrors('signup-pass', 'signup-pass-err', (v, final) => passcodeError(v, final));
    this.showToggle('signup-pass', 'signup-pass-show');
    this.onSubmit('signup-form', () => {
      const email = this.value('signup-email');
      const pass = this.value('signup-pass');
      const bad = this.check('signup-email', 'signup-email-err', emailError(email, this.now(), true))
        || this.check('signup-pass', 'signup-pass-err', passcodeError(pass, true));
      if (!bad) h.onSignUp(email, pass);
    });
    $('signup-to-signin').addEventListener('click', () => h.onOpen('signin'));
    $('signup-back').addEventListener('click', () => h.onBack());

    // sign-in
    text('signin-title', A.signInTitle);
    text('signin-email-label', A.emailLabel);
    $<HTMLInputElement>('signin-email').placeholder = A.emailPlaceholder;
    text('signin-pass-label', A.passcodeLabelSignIn);
    text('signin-submit', M.signIn);
    text('signin-forgot', A.forgot);
    withEmail($('signin-forgot-help'), A.forgotHelp(A.contactEmail));
    text('signin-to-signup', A.toSignUp);
    text('signin-back', M.back);
    this.liveErrors('signin-email', 'signin-email-err', (v, final) => emailError(v, this.now(), final));
    this.showToggle('signin-pass', 'signin-pass-show');
    this.onSubmit('signin-form', () => {
      const email = this.value('signin-email');
      const pass = this.value('signin-pass');
      if (this.check('signin-email', 'signin-email-err', emailError(email, this.now(), true))) return;
      if (!pass) return $('signin-pass').focus();
      h.onSignIn(email, pass);
    });
    $('signin-forgot').addEventListener('click', () => {
      const help = $('signin-forgot-help');
      help.hidden = !help.hidden;
    });
    $('signin-to-signup').addEventListener('click', () => h.onOpen('signup'));
    $('signin-back').addEventListener('click', () => h.onBack());

    // profile
    text('profile-title', A.profileTitle);
    text('profile-hint', A.profileHint);
    text('profile-college-label', A.college);
    text('profile-major-label', A.major);
    text('profile-interlink-label', A.interlink);
    text('profile-gender-label', A.gender);
    text('profile-save', A.save);
    text('profile-back', M.back);
    $('profile-save').addEventListener('click', () => {
      const p = this.lists && completeProfile(this.draft, this.lists);
      if (!p) return this.message('profile', A.errors.incomplete);
      h.onSaveProfile(p);
    });
    $('profile-back').addEventListener('click', () => h.onBack());

    // name
    text('name-title', A.nameTitle);
    text('name-hint', A.nameHint);
    text('name-more', A.moreNames);
    text('name-back', M.back);
    $('name-more').addEventListener('click', () => h.onMoreNames());
    $('name-back').addEventListener('click', () => h.onBack());

    // account
    text('account-title', A.accountTitle);
    text('account-rename', A.changeName);
    text('account-edit', A.editProfile);
    text('account-passcode', A.changePasscode);
    text('account-signout', A.signOut);
    text('account-delete', A.deleteAccount);
    text('account-unsent-text', A.unsent);
    text('account-signout-anyway', A.signOutAnyway);
    text('account-stay', A.stay);
    text('account-back', M.back);
    $('account-rename').addEventListener('click', () => h.onChangeName());
    $('account-edit').addEventListener('click', () => h.onEditProfile());
    $('account-passcode').addEventListener('click', () => h.onOpen('passcode'));
    $('account-signout').addEventListener('click', () => h.onSignOut(false));
    $('account-signout-anyway').addEventListener('click', () => h.onSignOut(true));
    $('account-stay').addEventListener('click', () => this.warnUnsent(false));
    $('account-delete').addEventListener('click', () => h.onOpen('delete'));
    $('account-back').addEventListener('click', () => h.onBack());

    // passcode
    text('passcode-title', A.changePasscode);
    text('passcode-current-label', A.currentPasscode);
    text('passcode-next-label', A.newPasscode);
    text('passcode-warn', A.passcodeWarn);
    text('passcode-submit', A.save);
    text('passcode-back', M.back);
    this.liveErrors('passcode-next', 'passcode-next-err', (v, final) => passcodeError(v, final));
    this.showToggle('passcode-next', 'passcode-next-show');
    this.onSubmit('passcode-form', () => {
      const current = this.value('passcode-current');
      const next = this.value('passcode-next');
      if (!current) return $('passcode-current').focus();
      if (this.check('passcode-next', 'passcode-next-err', passcodeError(next, true))) return;
      h.onChangePasscode(current, next);
    });
    $('passcode-back').addEventListener('click', () => h.onBack());

    // delete
    text('delete-title', A.deleteTitle);
    text('delete-warn', A.deleteWarn);
    text('delete-pass-label', A.passcodeLabelSignIn);
    text('delete-submit', A.deleteConfirm);
    text('delete-back', M.back);
    this.onSubmit('delete-form', () => {
      const pass = this.value('delete-pass');
      if (!pass) return $('delete-pass').focus();
      h.onDelete(pass);
    });
    $('delete-back').addEventListener('click', () => h.onBack());
  }

  /** Show one account screen (or none). Called every frame; touches the DOM only on change. */
  show(screen: AccountScreen | null): void {
    if (screen === this.shown) return;
    this.shown = screen;
    for (const [s, el] of this.sections) el.hidden = s !== screen;
  }

  /** Clear a form's fields and messages (passcodes never stay on screen). */
  reset(screen: AccountScreen): void {
    const el = this.sections.get(screen)!;
    for (const input of el.querySelectorAll('input')) {
      if (input.type === 'password' || input.type === 'text') input.value = '';
      if (input.dataset.pass) input.type = 'password';
    }
    for (const err of el.querySelectorAll('.err')) err.textContent = '';
    for (const b of el.querySelectorAll<HTMLButtonElement>('button.show')) b.textContent = A.show;
    if (screen === 'signin') $('signin-forgot-help').hidden = true;
    if (screen === 'account') {
      this.warnUnsent(false);
      this.note(null);
    }
    this.busy(screen, false);
  }

  /** Disable a screen's buttons while its request runs. */
  busy(screen: AccountScreen, on: boolean): void {
    const el = this.sections.get(screen)!;
    for (const b of el.querySelectorAll<HTMLButtonElement>('button')) b.disabled = on;
    el.classList.toggle('busy', on);
  }

  /** The message under a form (an error, or null to clear it). */
  message(screen: AccountScreen, msg: string | null): void {
    const id = `${screen}-msg`;
    if (screen === 'account') return this.note(msg);
    text(id, msg ?? '');
  }

  /** An error under a form, by reason code (account-rules.ts, net.ts, the server). */
  fail(screen: AccountScreen, reason: string): void {
    const special: Record<string, string> = { taken: A.nameTaken, tooManyRenames: A.tooManyRenames };
    this.message(screen, special[reason] ?? A.errors[reason] ?? A.errors.failed);
  }

  /** After a passcode change, back on the account screen. */
  passcodeSaved(): void {
    this.note(A.passcodeSaved);
  }

  /** Prefill the sign-in email (after an «already registered» sign-up). */
  prefillEmail(screen: 'signin' | 'signup', email: string): void {
    $<HTMLInputElement>(`${screen}-email`).value = email;
  }

  /** The profile form: colleges and majors from the server, prefilled from the account. */
  fillProfile(lists: ProfileLists | null, me: Me | null): void {
    this.lists = lists;
    this.draft = {
      college: me?.college ?? null,
      major: me?.major ?? null,
      interlink: me?.interlink ?? null,
      gender: me?.gender ?? null,
    };
    this.message('profile', lists ? null : A.loading);
    this.renderProfile();
  }

  private renderProfile(): void {
    const l = this.lists;
    const d = this.draft;
    const set = (patch: Partial<ProfileDraft>) => {
      this.draft = { ...this.draft, ...patch };
      this.message('profile', null);
      this.renderProfile();
    };
    choices($('profile-colleges'), l ? l.colleges.map((c) => ({ value: c.code, label: c.nameAr })) : [], d.college, (college) =>
      set({ college, major: college === d.college ? d.major : null }),
    );
    choices($('profile-majors'), l ? majorsOf(l, d.college).map((m) => ({ value: m.code, label: m.nameAr })) : [], d.major, (major) =>
      set({ major }),
    );
    $('profile-major-label').hidden = !d.college;
    choices($('profile-interlink'), [{ value: true, label: A.yes }, { value: false, label: A.no }], d.interlink, (interlink) =>
      set({ interlink }),
    );
    choices($('profile-gender'), [{ value: 'm' as const, label: A.male }, { value: 'f' as const, label: A.female }], d.gender, (gender) =>
      set({ gender }),
    );
  }

  /** Three name cards, the current name and how many changes are left today. */
  fillNames(cards: NameChoice[] | null, me: Me | null, msg: string | null = null): void {
    text('name-current', me?.name ? A.currentName(me.name, me.renamesLeft) : '');
    const box = $('name-cards');
    box.replaceChildren(
      ...(cards ?? []).map((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'card';
        b.textContent = c.label; // text, never HTML
        b.addEventListener('click', () => this.h.onPickName(c));
        return b;
      }),
    );
    text('name-msg', msg ?? (cards ? '' : A.loading));
  }

  /** The account screen: name, email and profile summary. */
  fillAccount(me: Me | null, lists: ProfileLists | null): void {
    text('account-name', me?.name ?? (me ? M.chooseName : A.loading));
    text('account-email', me?.email ?? '');
    for (const id of ['passcode-email', 'delete-email']) $<HTMLInputElement>(id).value = me?.email ?? '';
    const college = lists?.colleges.find((c) => c.code === me?.college)?.nameAr;
    const major = lists?.majors.find((m) => m.code === me?.major)?.nameAr;
    text('account-profile', college && major ? `${college} · ${major}` : '');
    $('account-rename').hidden = !me?.profileComplete;
    $('account-edit').textContent = me?.profileComplete ? A.editProfile : M.completeAccount;
  }

  /** «لديك جولة لم تُرسل بعد…» with «اخرج على أي حال» and «ابقَ». */
  warnUnsent(on: boolean): void {
    $('account-unsent').hidden = !on;
  }

  /** A short line on the account screen («تم تغيير الرمز ✓»). */
  note(msg: string | null): void {
    const el = $('account-msg');
    el.hidden = !msg;
    el.textContent = msg ?? '';
  }

  // ---------- form helpers ----------
  private value(id: string): string {
    return $<HTMLInputElement>(id).value;
  }

  /** Show `err` under the field; true (and focus) if there is one. */
  private check(inputId: string, errId: string, err: string | null): boolean {
    text(errId, err ? A.errors[err] : '');
    if (err) $(inputId).focus();
    return !!err;
  }

  /** Errors under the field as the student types, and in full once they leave it. */
  private liveErrors(inputId: string, errId: string, judge: (v: string, final: boolean) => string | null): void {
    const input = $<HTMLInputElement>(inputId);
    const show = (final: boolean) => {
      const err = judge(input.value, final && input.value !== '');
      text(errId, err ? A.errors[err] : '');
    };
    input.addEventListener('input', () => show(false));
    input.addEventListener('blur', () => show(true));
  }

  /** «إظهار» / «إخفاء» next to a passcode field. */
  private showToggle(inputId: string, buttonId: string): void {
    const input = $<HTMLInputElement>(inputId);
    const b = $<HTMLButtonElement>(buttonId);
    input.dataset.pass = '1';
    b.textContent = A.show;
    b.addEventListener('click', () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      b.textContent = hidden ? A.hide : A.show;
    });
  }

  private onSubmit(formId: string, go: () => void): void {
    $<HTMLFormElement>(formId).addEventListener('submit', (e) => {
      e.preventDefault();
      go();
    });
  }
}
