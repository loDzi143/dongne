import { isRouteErrorResponse, useRouteError } from 'react-router';

import { SignScreen } from '@/components/layout/sign-screen/sign-screen';
import { PixelButton } from '@/components/ui/pixel-button/pixel-button';
import { useI18n } from '@/i18n/use-i18n';

/** Last-resort screen for errors thrown while rendering a route. */
export function RouteError() {
  const error = useRouteError();
  const { t } = useI18n();
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : null;

  return (
    <SignScreen
      signKo="공사 중"
      signEn={t.error.sign}
      title={t.error.title}
      action={
        <PixelButton
          variant="primary"
          onClick={() => {
            window.location.reload();
          }}
        >
          {t.error.reload}
        </PixelButton>
      }
    >
      <p>{t.error.text}</p>
      {detail && <p>{detail}</p>}
    </SignScreen>
  );
}
