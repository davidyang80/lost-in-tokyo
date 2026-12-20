import { Suspense, lazy, useEffect, useState } from 'react';
import Walks from './walks/Walks.tsx';

const Trips = lazy(() => import('./trips/Trips.tsx'));
const Golf = lazy(() => import('./golf/Golf.tsx'));

export default function App() {
  const [hash, setHash] = useState(location.hash);

  useEffect(() => {
    const onChange = () => setHash(location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  if (hash.startsWith('#/trips')) {
    return (
      <Suspense fallback={null}>
        <Trips />
      </Suspense>
    );
  }
  if (hash.startsWith('#/golf')) {
    return (
      <Suspense fallback={null}>
        <Golf />
      </Suspense>
    );
  }
  return <Walks />;
}
