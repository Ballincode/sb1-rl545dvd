import React from 'react';
import { Chrome as Home } from 'lucide-react-native';

interface HomeIconProps {
  size?: number;
  color?: string;
}

// Dedicated Home icon component that ensures consistency
export const HomeIconComponent: React.FC<HomeIconProps> = ({ 
  size = 24, 
  color = '#6B7280' 
}) => {
  return (
    <Home 
      size={size} 
      color={color} 
      strokeWidth={2}
      // Force the icon to always be the Home icon
      testID="home-icon"
    />
  );
};

export default HomeIconComponent;