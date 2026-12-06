window.CAFE_DATA = {
  menuItems: [
    { id: 1, name: "Mango Juice", price: 120, image: "items/mango.jpg", category: "special", type: "juice" },
    { id: 2, name: "Cold Coffee", price: 150, image: "items/coldcoffee.jpg", category: "special", type: "drinks-coffee" },
    { id: 3, name: "Burger & Fries", price: 200, image: "items/Burger.jpg", category: "special", type: "fast-food" },
    { id: 4, name: "Veg Sandwich", price: 90, image: "items/ClubSandwich.jpg", category: "normal", type: "snacks" },
    { id: 5, name: "Hot Chocolate", price: 130, image: "items/Hot Chocolate.jpg", category: "normal", type: "drinks-coffee" },
    { id: 6, name: "Chicken Wrap", price: 160, image: "items/Burger.jpg", category: "normal", type: "fast-food" },
    { id: 7, name: "Iced Tea", price: 100, image: "items/redlemon.jpg", category: "normal", type: "drinks-coffee" },
    { id: 8, name: "French Fries", price: 80, image: "items/Burger.jpg", category: "normal", type: "fast-food" },
    { id: 9, name: "Grilled Paneer", price: 180, image: "items/ClubSandwich.jpg", category: "normal", type: "snacks" },
    { id: 10, name: "Brownie", price: 70, image: "items/Brownie.jpg", category: "normal", type: "snacks" },
    { id: 11, name: "Pasta Alfredo", price: 190, image: "items/Burger.jpg", category: "normal", type: "fast-food" },
    { id: 12, name: "Club Sandwich", price: 140, image: "items/ClubSandwich.jpg", category: "special", type: "snacks" },
    { id: 13, name: "Lemon Mojito", price: 110, image: "items/redlemon.jpg", category: "normal", type: "drinks-coffee" },
    { id: 14, name: "Paneer Tikka", price: 170, image: "items/ClubSandwich.jpg", category: "normal", type: "snacks" },
    { id: 15, name: "Hot Latte", price: 135, image: "items/coffee.jpg", category: "normal", type: "drinks-coffee" },
    { id: 16, name: "Choco Shake", price: 150, image: "items/Hot Chocolate.jpg", category: "normal", type: "drinks-coffee" },
    { id: 17, name: "Veg Pizza", price: 220, image: "items/Burger.jpg", category: "normal", type: "fast-food" },
    { id: 18, name: "Cheese Garlic Bread", price: 95, image: "items/ClubSandwich.jpg", category: "normal", type: "snacks" },
    { id: 19, name: "Smoothie Bowl", price: 160, image: "items/mango.jpg", category: "normal", type: "snacks" },
    { id: 20, name: "Tandoori Momos", price: 140, image: "items/ClubSandwich.jpg", category: "normal", type: "snacks" }
  ],
  features: [
    {
      icon: "☕",
      title: "Specialty Coffee",
      description: "Rich espresso, creamy lattes, and bold brews made from premium beans."
    },
    {
      icon: "🍎",
      title: "Fresh Juices",
      description: "Hydrate with a variety of freshly pressed fruit & vegetable juices."
    },
    {
      icon: "🍔",
      title: "Fast Food Delights",
      description: "From crispy fries to burgers and sandwiches — satisfy every craving."
    },
    {
      icon: "❤️",
      title: "Healthy Options",
      description: "Smoothie bowls, salads, and snacks made with wellness in mind."
    },
    {
      icon: "🍪",
      title: "Baked Goodies",
      description: "Cookies, croissants, muffins, and more — fresh every day."
    },
    {
      icon: "😊",
      title: "Great Vibes",
      description: "Relax, work, or chill with friends over a comforting cup."
    }
  ],
  testimonials: [
    {
      name: "Riya Sharma",
      message: "Absolutely love this place! The coffee is divine and the ambience is perfect for reading or chatting with friends.",
      rating: 5
    },
    {
      name: "Aman Verma",
      message: "Best cold brew in town. The food is always fresh and the staff is super friendly.",
      rating: 4
    },
    {
      name: "Pooja Mehta",
      message: "Great vibes, tasty snacks, and peaceful music. A must-visit cafe!",
      rating: 5
    },
    {
      name: "Karan Singh",
      message: "A hidden gem. Their hot chocolate and samosas are unbeatable!",
      rating: 4
    },
    {
      name: "Sneha Joshi",
      message: "Such a calm environment. I always bring my laptop and work here.",
      rating: 5
    },
    {
      name: "Raj Patel",
      message: "Top-notch service. The baristas know how to make you feel at home.",
      rating: 5
    }
  ],
  gallery: Array.from({ length: 12 }, (_, i) => `gallery/img${i + 1}.jpg`)
};
