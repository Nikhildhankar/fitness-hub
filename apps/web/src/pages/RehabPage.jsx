import React from 'react';
import InjuriesPage from './InjuriesPage.jsx';
import { CLINICAL_PROTOCOLS } from '../data/clinicalProtocols.js';

export { CLINICAL_PROTOCOLS };

export default function RehabPage(props) {
  return <InjuriesPage initialTab="rehab" {...props} />;
}
