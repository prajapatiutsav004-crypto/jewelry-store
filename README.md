# Eternal Elegance - Luxury Jewelry E-commerce Website

A stunning, 3D-enhanced jewelry e-commerce website built with Next.js 16, React 19, and Tailwind CSS featuring traditional luxury design aesthetics.

## Features ✨

- **3D Hero Section**: Interactive 3D rotating ring animation using Three.js
- **Luxury Design**: Gold accents, elegant typography, and smooth animations
- **Product Gallery**: Filterable product grid with hover effects
- **Shopping Cart**: Functional shopping bag drawer
- **Contact Form**: Beautifully styled contact section
- **Responsive**: Works on mobile, tablet, and desktop
- **Dark Luxury Theme**: Black & gold color scheme for premium feel

## Tech Stack 🛠️

- Next.js 16 (App Router)
- React 19
- Tailwind CSS v4
- Three.js (3D effects)
- Modern CSS animations

## Prerequisites

Make sure you have:
- Node.js 20+ installed
- npm or yarn package manager

## Installation & Setup

```bash
cd jewelry-store

# Install dependencies
npm install

# Development server
npm run dev

# Build for production
npm run build
```

## Project Structure

```
jewelry-store/
├── src/
│   ├── app/
│   │   ├── globals.css      # Global styles & utilities
│   │   ├── layout.js        # Root layout
│   │   └── page.js         # Main page (home)
│   └── components/
│       ├── Header.js        # Navigation header
│       ├── Footer.js        # Site footer
│       ├── Hero3D.js        # 3D hero animation
│       ├── ProductCard.js   # Individual product card
│       ├── FeaturedProducts.js   # Featured products grid
│       ├── ProductGallery.js    # Filterable gallery
│       ├── StorySection.js     # Brand story section
│       ├── ContactForm.js      # Contact form
│       └── ShoppingBag.js      # Cart drawer
├── public/                  # Static assets
└── README.md                # This file
```

## Customization

### Colors
Edit `src/app/globals.css` to change gold shades:
```css
.gold-text {
  background: linear-gradient(135deg, #FFD700 0%, #D4AF37 50%, #C5A026 100%);
}
```

### Logo
In `Header.js`, change "Eternal Elegance" to your brand name.

### Products
Edit `src/components/FeaturedProducts.js` and `ProductGallery.js`:
```javascript
{
  id: 1,
  name: 'Product Name',
  price: 12500,
  image: '/images/product.jpg',
  category: 'Rings',
}
```

### Images
Replace Unsplash URLs with your product images in the component files.

## License

MIT - feel free to use for personal or commercial projects!

---

Built with ❤️ using React & Next.js
