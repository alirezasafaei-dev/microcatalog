import { render, screen, fireEvent } from '@testing-library/react';
import ImageGallery from '@/components/ImageGallery';

const mockMedia = [
  { id: '1', type: 'image' as const, url: '/test1.jpg', alt: 'Photo 1' },
  { id: '2', type: 'image' as const, url: '/test2.jpg', alt: 'Photo 2' },
];

describe('ImageGallery', () => {
  it('shows placeholder when no media', () => {
    const { container } = render(<ImageGallery media={[]} title="Test" />);
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
  });

  it('renders main image', () => {
    render(<ImageGallery media={mockMedia} title="Test" />);
    const images = screen.getAllByRole('img');
    expect(images.length).toBeGreaterThanOrEqual(1);
  });

  it('renders thumbnails when multiple media', () => {
    render(<ImageGallery media={mockMedia} title="Test" />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBe(2);
  });

  it('switches main image on thumbnail click', () => {
    render(<ImageGallery media={mockMedia} title="Test" />);
    const thumbnails = screen.getAllByRole('button');
    fireEvent.click(thumbnails[1]);
    const images = screen.getAllByRole('img');
    expect(images[0]).toHaveAttribute('alt', 'Photo 2');
  });
});
