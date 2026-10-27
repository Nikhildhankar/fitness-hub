import React from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import TodayWorkoutView from '../components/app/TodayWorkoutView.jsx';

export default function TodayPage({
  onOpenFlareUp,
  onOpenRehabLogger,
  onUpdateInjury,
}) {
  const { navigate } = useRouter();
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <TodayWorkoutView
        onOpenPainModal={() => {
          const btn = document.getElementById('pain-button-trigger');
          if (btn) btn.click();
        }}
        onOpenFlareUpModal={onOpenFlareUp}
        onOpenRehabLogger={onOpenRehabLogger}
        onUpdateInjury={onUpdateInjury}
      />
    </div>
  );
}
