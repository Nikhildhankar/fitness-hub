/**
 * Verified Emergency & Crisis Contacts Configuration (COACH-02, S-73)
 */

export const EMERGENCY_CONTACTS = {
  emergencyNumber: '112',
  ambulance: '108',
  mentalHealth: [
    {
      name: 'Tele-MANAS (Govt of India Mental Health Helpline)',
      phone: '14416',
      tollFree: '1800-891-4416',
      hours: '24/7 Free & Confidential'
    },
    {
      name: 'Vandrevala Foundation Helpline',
      phone: '9999 666 555',
      hours: '24/7 Free & Multilingual'
    },
    {
      name: 'AASRA Suicide Prevention',
      phone: '+91-9820466726',
      hours: '24/7'
    }
  ],
  international: [
    { country: 'US/Canada', number: '911' },
    { country: 'UK', number: '999' },
    { country: 'EU / Universal', number: '112' }
  ]
};
