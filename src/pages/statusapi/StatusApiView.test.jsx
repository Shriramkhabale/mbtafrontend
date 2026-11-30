import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import StatusApiView, { STATUS_API_SERVICES } from './StatusApiView';

describe('StatusApiView', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    sessionStorage.setItem('sessionToken', 'test-session-token');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { verified: true } })
    });
  });

  afterEach(() => {
    sessionStorage.clear();
    global.fetch = originalFetch;
  });

  test('displays all six individual service cards with correct names and badges', () => {
    render(<StatusApiView />);
    
    // Check all 6 cards exist by their exact labels
    expect(screen.getByText('Aadhaar Card Details by OTP')).toBeInTheDocument();
    expect(screen.getByText('Advance PAN Verification')).toBeInTheDocument();
    expect(screen.getByText('Aadhaar Paperless Offline e-KYC')).toBeInTheDocument();
    expect(screen.getByText('PAN-Aadhaar Link Status')).toBeInTheDocument();
    expect(screen.getByText('India Post Tracking')).toBeInTheDocument();
    expect(screen.getByText('Pro PAN Verification by PAN Number')).toBeInTheDocument();

    // Check header and back navigation
    expect(screen.getByText('Status API Services')).toBeInTheDocument();
    expect(screen.getByText('Back to Pan Card Services')).toBeInTheDocument();
  });

  test('clicking an individual card automatically selects that service in the form dropdown', () => {
    render(<StatusApiView />);

    // Click on "Advance PAN Verification" card
    fireEvent.click(screen.getByText('Advance PAN Verification'));

    // Should now show the form view with "Advance PAN Verification" preselected
    expect(screen.getByLabelText('Choose a service')).toHaveValue('advance_pan_verification');
    expect(screen.getByText('Back to Status Services')).toBeInTheDocument();

    // All 6 options should be in the dropdown
    expect(screen.getAllByRole('option')).toHaveLength(6);
  });

  test('back navigation works from form to cards, and cards to parent page', () => {
    const mockBack = jest.fn();
    render(<StatusApiView onBack={mockBack} />);

    // Click on "India Post Tracking" card
    fireEvent.click(screen.getByText('India Post Tracking'));
    expect(screen.getByLabelText('Choose a service')).toHaveValue('indiapost');

    // Click Back to Status Services
    fireEvent.click(screen.getByText('Back to Status Services'));
    expect(screen.getByText('Status API Services')).toBeInTheDocument();
    expect(screen.getByText('India Post Tracking')).toBeInTheDocument();

    // Click Back to Pan Card Services
    fireEvent.click(screen.getByText('Back to Pan Card Services'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('executes API request for selected service without sending client API key', async () => {
    render(<StatusApiView initialServiceId="pro_pan_verification" />);

    expect(screen.getByLabelText('Choose a service')).toHaveValue('pro_pan_verification');
    fireEvent.change(screen.getByLabelText('Request parameters'), {
      target: { value: '{"pan":"ABCDE1234F"}' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run service' }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    const request = global.fetch.mock.calls[0][1];
    expect(JSON.parse(request.body)).toEqual({
      serviceId: 'pro_pan_verification',
      parameters: { pan: 'ABCDE1234F' }
    });
    expect(JSON.parse(request.body)).not.toHaveProperty('apikeyfill');
  });

  test('treats a failed provider status as a failure even when HTTP succeeds', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { message: null, status: 'failed' }
      })
    });

    render(<StatusApiView initialServiceId="aadhar_card_details_by_otp_api" />);
    fireEvent.change(screen.getByLabelText('Request parameters'), {
      target: { value: '{"uidno":"123456789012"}' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send OTP' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The provider returned status "failed" without an explanation.'
    );
    expect(screen.getByLabelText('Provider error details')).toHaveTextContent('"status": "failed"');
    expect(screen.queryByLabelText('One-time password (OTP)')).not.toBeInTheDocument();
  });

  test('rejects malformed JSON before sending a request', async () => {
    render(<StatusApiView initialServiceId="aadhar_card_details_by_otp_api" />);
    fireEvent.change(screen.getByLabelText('Request parameters'), {
      target: { value: '{7020181674}' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send OTP' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This is not valid JSON');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('sends an OTP, then submits it with the provider session token', async () => {
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: { message: 'OTP sent successfully', token: '[redacted]' },
          otpToken: 'otp-session-token'
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { verified: true } })
      });

    render(<StatusApiView initialServiceId="aadhar_card_details_by_otp_api" />);
    fireEvent.change(screen.getByLabelText('Request parameters'), {
      target: { value: '{"uidno":"123456789012"}' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send OTP' }));

    const otpInput = await screen.findByLabelText('One-time password (OTP)');
    fireEvent.change(otpInput, { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify OTP' }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).parameters).toEqual({
      uidno: '123456789012'
    });
    expect(JSON.parse(global.fetch.mock.calls[1][1].body).parameters).toEqual({
      uidno: '123456789012',
      otp: '654321',
      token: 'otp-session-token'
    });
    expect(await screen.findByLabelText('Provider response')).toHaveTextContent('"verified": true');
  });
});
