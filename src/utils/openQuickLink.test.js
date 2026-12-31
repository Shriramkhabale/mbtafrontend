import openQuickLink from './openQuickLink';

describe('openQuickLink', () => {
  test('navigates to same-origin links in the current app', () => {
    const navigate = jest.fn();
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);

    openQuickLink(`${window.location.origin}/project-shortcut?from=quick-links#home`, navigate);

    expect(navigate).toHaveBeenCalledWith('/project-shortcut?from=quick-links#home');
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  test('opens external links in a new tab', () => {
    const navigate = jest.fn();
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);

    openQuickLink('https://example.com/project', navigate);

    expect(openSpy).toHaveBeenCalledWith('https://example.com/project', '_blank', 'noopener,noreferrer');
    expect(navigate).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });
});
