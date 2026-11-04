import maze from './learning/maps/maze.jpg';
import racing from './learning/maps/racing.jpg';
import football from './learning/maps/football.jpg';

// Cropped at the printed 0/300 and 0/200 coordinate grid, then resampled
// to 1200×800. The original outside border is not part of the map coordinates.
export const STANDARD_MAPS=[
    {name:'Maze',image:maze,width:300,height:200},
    {name:'Racing',image:racing,width:300,height:200},
    {name:'Football',image:football,width:300,height:200}
];
export async function embeddedStandardMap(map){
    const response=await fetch(map.image);if(!response.ok)throw new Error('Image could not be opened.');
    const blob=await response.blob();
    const image=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
    });
    return {...map,image};
}
