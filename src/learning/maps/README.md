# CoCube standard maps

Source: the existing CoCube ICON wiki teaching images, `comaps-*-map.png`.
These are the maze, racing and football maps (the music/card-ID mat is not a coordinate map).

The raster images include an outside border. Crop at the printed coordinate grid
before mapping the bitmap to X=0–300, Y=0–200, rather than stretching that border
into the physical coordinate range:

| Image | Source size | Crop (left, top, right, bottom) |
| --- | --- | --- |
| Maze | 1000 × 698 | 32, 32, 970, 666 |
| Racing | 1432 × 1000 | 45, 45, 1388, 955 |
| Football | 1432 × 1000 | 45, 45, 1388, 955 |

Resample each crop to 1200 × 800 and save as JPEG, quality 91. The crop uses
the printed grid rather than decorative circle/text centers. Raster precision
is approximately one map coordinate unit; this does not change robot sensor data.
Selecting a preset embeds its image in the project, just like custom import.
