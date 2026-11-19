import { createBrowserRouter } from 'react-router';

import { RouteError } from './routes/error/route-error';
import { HomeRoute } from './routes/home/home-route';
import { NotFoundRoute } from './routes/not-found/not-found-route';

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomeRoute /> },
      { path: '*', element: <NotFoundRoute /> },
    ],
  },
]);
