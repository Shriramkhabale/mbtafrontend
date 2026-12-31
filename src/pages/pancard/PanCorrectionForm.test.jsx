import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PanCorrectionForm from './PanCorrectionForm';

const renderForm = (props = {}) => render(
  <PanCorrectionForm
    data={{ category: 'INDIVIDUAL' }}
    onChange={jest.fn()}
    onFileChange={jest.fn()}
    onSubmit={jest.fn()}
    onDownload={jest.fn()}
    isSubmitting={false}
    {...props}
  />
);

describe('PanCorrectionForm', () => {
  test('keeps optional upload labels free of required markers', () => {
    renderForm();

    expect(screen.getByText('Upload Applicant Photo', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Upload Applicant Signature', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Upload Identity Proof', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Upload Address Proof', { exact: true })).toBeInTheDocument();
    expect(document.getElementById('corrPhotoInput')).not.toBeRequired();
  });

  test('moves focus to the next field in visual order when CSS order differs from DOM order', () => {
    renderForm({
      tabs: [{
        id: 'epan_correction',
        fields: [
          { name: 'firstName' },
          { name: 'aadhaarNumber' }
        ]
      }]
    });

    const aadhaarInput = document.querySelector('[name="aadhaarNumber"]');
    const firstNameInput = document.querySelector('[name="firstName"]');
    const focusableElements = document.querySelectorAll(
      '.manual-pan-form input:not([type="hidden"]):not([type="file"]):not([disabled]), .manual-pan-form select:not([disabled]), .manual-pan-form textarea:not([disabled]), .manual-pan-form button:not([disabled]), .manual-pan-form a[href], .manual-pan-form [tabindex]:not([tabindex="-1"])'
    );

    focusableElements.forEach((element) => {
      element.getClientRects = () => [{}];
      element.getBoundingClientRect = () => ({
        top: element === aadhaarInput ? 100 : element === firstNameInput ? 101 : 2000,
        left: 0
      });
    });

    aadhaarInput.focus();
    fireEvent.keyDown(aadhaarInput, { key: 'Tab' });

    expect(firstNameInput).toHaveFocus();
  });
});
