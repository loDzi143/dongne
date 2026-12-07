import { SignScreen } from '@/components/layout/sign-screen/sign-screen';
import { PixelLink } from '@/components/ui/pixel-button/pixel-link';
import { useI18n } from '@/i18n/use-i18n';

export function NotFoundRoute() {
  const { t } = useI18n();
  return (
    <SignScreen
      signKo="막다른 길"
      signEn={t.notFound.sign}
      title={t.notFound.title}
      action={
        <PixelLink to="/" variant="primary">
          {t.notFound.back}
        </PixelLink>
      }
    >
      <p>{t.notFound.text}</p>
    </SignScreen>
  );
}
