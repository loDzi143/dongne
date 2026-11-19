import { isRouteErrorResponse, useRouteError } from 'react-router';

import { SignScreen } from '@/components/layout/sign-screen/sign-screen';
import { PixelButton } from '@/components/ui/pixel-button/pixel-button';

/** Last-resort screen for errors thrown while rendering a route. */
export function RouteError() {
  const error = useRouteError();
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : null;

  return (
    <SignScreen
      signKo="공사 중"
      signEn="Under construction"
      title="Something broke while drawing this screen"
      action={
        <PixelButton
          variant="primary"
          onClick={() => {
            window.location.reload();
          }}
        >
          Reload Dongne
        </PixelButton>
      }
    >
      <p>Reloading usually fixes it.</p>
      {detail && <p>{detail}</p>}
    </SignScreen>
  );
}
