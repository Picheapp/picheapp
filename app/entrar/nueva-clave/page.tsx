import TopBar from '@/components/TopBar';
import NewPasswordForm from './NewPasswordForm';

export const metadata = { title: 'Nueva contraseña — Pichea' };

export default function NuevaClave() {
  return (
    <>
      <TopBar title="Nueva contraseña" back="/entrar" />
      <section className="section" style={{ paddingBottom: 24 }}>
        <NewPasswordForm />
      </section>
    </>
  );
}
