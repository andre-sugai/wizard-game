import { SpriteData } from '../art/pixelSprites';

interface PixelSpriteProps {
  sprite: SpriteData;
  className?: string;
  size?: number;
  title?: string;
}

export function PixelSprite({ sprite, className = '', size, title }: PixelSpriteProps) {
  return (
    <svg
      viewBox={`0 0 ${sprite.width} ${sprite.height}`}
      shapeRendering="crispEdges"
      className={`pixel-sprite ${className}`.trim()}
      width={size}
      height={size ? Math.round((size * sprite.height) / sprite.width) : undefined}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {sprite.rects.map((rect, idx) => (
        <rect key={idx} x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill={rect.fill} />
      ))}
    </svg>
  );
}
