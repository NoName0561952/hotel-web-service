import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Account, api, Session } from '../api/hotel';
import { useSession } from '../sessionContext';

export default function AccountPage() {
  const { session, setSession } = useSession();
  const navigate = useNavigate();
  const [register, setRegister] = useState(false);
  const [result, setResult] = useState<{ text: string; error: boolean } | null>(null);

  const [passwordResult, setPasswordResult] = useState<{ text: string; error: boolean } | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const { currentPassword, newPassword, confirmation } = Object.fromEntries(new FormData(form));
    if (newPassword !== confirmation) {
      setPasswordResult({ text: 'Новые пароли не совпадают', error: true });
      return;
    }
    setChangingPassword(true);
    setPasswordResult(null);
    try {
      await api('/account/password', 'PUT', { currentPassword, newPassword }, session?.token);
      form.reset();
      setPasswordResult({ text: 'Пароль изменён. Остальные сеансы завершены.', error: false });
    } catch (error) {
      setPasswordResult({ text: (error as Error).message, error: true });
    } finally {
      setChangingPassword(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (session) {
        const account = await api<Account>('/account', 'PUT', data, session.token);
        setSession({ ...session, account });
        setResult({ text: 'Профиль сохранён', error: false });
      } else {
        const next = await api<Session>('/account/' + (register ? 'register' : 'login'), 'POST', data);
        setSession(next);
        navigate(next.account.role === 'STAFF' ? '/staff' : '/');
      }
    } catch (error) {
      setResult({ text: (error as Error).message, error: true });
    }
  }

  return (
    <main className="page">
      <h1>{session ? 'Профиль' : register ? 'Регистрация' : 'Вход'}</h1>
      <div className="form-card narrow">
        <form className="form" onSubmit={submit}>
          {(session || register) && <label>Имя<input name="name" defaultValue={session?.account.name} maxLength={120} required /></label>}
          {(session || register) && <label>Фамилия<input name="surname" autoComplete="family-name"
            defaultValue={session?.account.surname} maxLength={120} required /></label>}
          <label>Email<input name="email" type="email" defaultValue={session?.account.email} readOnly={!!session} required /></label>
          {session
            ? <label>Телефон<input name="phone" type="tel" defaultValue={session.account.phone} maxLength={40} /></label>
            : <label>Пароль<input name="password" type="password" minLength={8} required /></label>}
          <button>{session ? 'Сохранить' : register ? 'Создать аккаунт' : 'Войти'}</button>
        </form>
        {!session && <button className="secondary" onClick={() => { setRegister(!register); setResult(null); }}>
          {register ? 'У меня есть аккаунт' : 'Зарегистрироваться'}
        </button>}
        {result && <p role={result.error ? 'alert' : 'status'} className={result.error ? 'error' : 'success'}>{result.text}</p>}
      </div>
      {session && <section className="form-card narrow account-password">
        <h2>Смена пароля</h2>
        <form className="form" onSubmit={changePassword}>
          <label>Текущий пароль<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
          <label>Новый пароль<input name="newPassword" type="password" autoComplete="new-password" minLength={8} required /></label>
          <label>Повторите новый пароль<input name="confirmation" type="password" autoComplete="new-password" minLength={8} required /></label>
          <button disabled={changingPassword}>{changingPassword ? 'Сохранение…' : 'Изменить пароль'}</button>
        </form>
        {passwordResult && <p role={passwordResult.error ? 'alert' : 'status'}
          className={passwordResult.error ? 'error' : 'success'}>{passwordResult.text}</p>}
      </section>}
    </main>
  );
}
