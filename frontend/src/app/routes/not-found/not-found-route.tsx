import { SignScreen } from '@/components/layout/sign-screen/sign-screen';
import { PixelLink } from '@/components/ui/pixel-button/pixel-link';

export function NotFoundRoute() {
  return (
    <SignScreen
      signKo="막다른 길"
      signEn="Dead end"
      title="This street isn’t on the map"
      action={
        <PixelLink to="/" variant="primary">
          Back to town
        </PixelLink>
      }
    >
      <p>The address may be mistyped, or the place hasn’t been built yet.</p>
    </SignScreen>
  );
}
