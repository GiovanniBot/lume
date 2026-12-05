import { MotionConfig } from 'motion/react';
import { Outlet } from 'react-router';
import { UpdateBanner } from '../components/UpdateBanner';

export function Root() {
  // "user": follow the device's prefers-reduced-motion setting for every motion component.
  return (
    <MotionConfig reducedMotion="user">
      <Outlet />
      <UpdateBanner />
    </MotionConfig>
  );
}
