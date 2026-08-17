// Landmark copy + the camera framing used by the tour buttons.
// Positions come from geo.js, so the cameras stay glued to the real layout.
import * as THREE from 'three';
import { GEO } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Camera framing relative to a landmark's real position. */
const at = (key, dx, dy, dz, ty = 12) => ({
  pos: V(GEO[key].x + dx, dy, GEO[key].z + dz),
  target: V(GEO[key].x, ty, GEO[key].z),
});
const S = GEO.stadium;

export const LANDMARKS = {
  tillman: {
    title: 'Tillman Hall',
    kicker: 'The Clock Tower',
    year: 'Opened with the college, 1893',
    tour: 'Tillman',
    body: `The building everyone pictures when they picture Clemson. Its red-brick clock tower rises over Bowman Field and sets the rhythm of the day for anyone walking to class. Known for decades simply as Main Building, it was renamed in 1946 for Benjamin Ryan Tillman, a founding trustee whose white-supremacist politics have made the name a long-running point of contention; trustees voted in 2020 to restore the name Old Main, but state law has kept the change from taking effect.`,
    cam: at('tillman', 25, 60, -180, 42),
  },
  stadium: {
    title: 'Memorial Stadium',
    kicker: 'Death Valley',
    year: 'First game 1942',
    tour: 'Death Valley',
    body: `Eighty-thousand-odd seats poured into a natural bowl west of campus — exactly where it sits under you now, a half-mile walk down Fort Hill Street. The nickname came from an opposing coach at Presbyterian College who groused about hauling his team "up to Clemson to play in Death Valley" — and it stuck hard enough that the school leaned all the way in.`,
    cam: at('stadium', 0, 195, 320, 12),
  },
  hill: {
    title: 'The Hill',
    kicker: 'East End',
    year: 'The run began in 1967',
    tour: 'The Hill',
    body: `A grass bank at the open end of the stadium — the end that faces campus, so the team's walk from the locker room ends at the top of it. They touch the rock and sprint down into the noise, a ritual a broadcaster once called the most exciting twenty-five seconds in college football.`,
    cam: { pos: V(S.x + 210, 60, S.z - 110), target: V(S.x + 109, 18, S.z) },
  },
  rock: {
    title: "Howard's Rock",
    kicker: 'Talisman',
    year: 'On its pedestal since 1966',
    tour: 'The Rock',
    body: `A chunk of white flint carried back from the real Death Valley in California and handed to coach Frank Howard, who reportedly used it as a doorstop before someone thought to mount it. Players rub it on the way down the hill. Howard's own instruction was blunt: give the game everything you have, or keep your hands off his rock.`,
    cam: { pos: V(S.x + 160, 33, S.z + 27), target: V(S.x + 133, 24, S.z) },
  },
  esso: {
    title: 'The Esso Club',
    kicker: 'Local Legend · Est. 1933',
    year: 'Filling station turned tavern',
    tour: 'Esso Club',
    body: `It started as a Standard Oil filling station on the edge of campus in 1933, sold cold drinks to mill workers and cadets, and never quite stopped. The pumps are long gone; the name and the porch stayed. A short walk up the highway from Death Valley, it is where gameday officially begins — and where a win gets talked over until closing.`,
    cam: at('esso', 30, 26, 75, 6),
  },
  tigertown: {
    title: 'Tiger Town Tavern',
    kicker: 'Local Legend · College Ave',
    year: 'Pouring since 1977',
    tour: 'Tiger Town',
    body: `The corner anchor of downtown Clemson, a block up College Avenue from campus. Burgers and beer downstairs, pool tables upstairs, and three generations of alumni who can tell you exactly which booth they were in when the Tigers won it all. Turning twenty-one at midnight under the TTT sign is a campus rite of passage.`,
    cam: at('tigertown', -24, 13, -46, 8),
  },
  bowman: {
    title: 'Bowman Field',
    kicker: 'The Front Lawn',
    year: 'Historic drill field',
    tour: 'Bowman',
    body: `Ten acres of open grass between Tillman and Highway 93. Clemson was a military college until 1955 and cadets drilled here in formation; the same lawn now holds hammocks, spikeball, club tables and the occasional flash snowball fight. It is the campus's living room.`,
    cam: at('bowman', 0, 95, -210, 8),
  },
  sikes: {
    title: 'Sikes Hall',
    kicker: 'Administration',
    year: 'Built 1904 as the library',
    tour: 'Sikes',
    body: `A brick block with a white cupola that started life as the college library and now houses the president's office and the administrative machinery of the university. It is named for Enoch Walter Sikes, president through the lean years of 1925 to 1940.`,
    cam: at('sikes', -30, 46, -95),
  },
  cooper: {
    title: 'R. M. Cooper Library',
    kicker: 'Library',
    year: 'Opened 1966',
    tour: 'Library',
    body: `Six floors of mid-century concrete fins at the head of the reflection pond. Named for Robert Muldrow Cooper, a longtime chair of the board of trustees. Its bottom floor keeps the late-night, coffee-fumed hours that every finals week demands.`,
    cam: at('cooper', 0, 72, -130, 20),
  },
  pond: {
    title: 'Reflection Pond',
    kicker: 'Below the Library',
    year: '',
    tour: 'The Pond',
    body: `A long rectangle of still water running north from the library plaza, edged in stone and lined with benches. It doubles as the traditional backdrop for graduation photographs and — less officially — as a destination for the occasional post-victory swim.`,
    cam: at('pond', -105, 62, -55, 0),
  },
  forthill: {
    title: 'Fort Hill',
    kicker: 'Calhoun Mansion',
    year: 'National Historic Landmark',
    tour: 'Fort Hill',
    body: `The white-columned house at the origin of the whole place, still standing in the middle of the campus that grew around it. It was the plantation home of John C. Calhoun and later of his son-in-law Thomas Green Clemson — an estate whose fields and household were worked by enslaved people. Thomas Clemson willed the property to South Carolina to found an agricultural college.`,
    cam: at('forthill', 85, 45, -70, 10),
  },
  hendrix: {
    title: 'Hendrix Student Center',
    kicker: 'Student Life',
    year: '',
    tour: 'Hendrix Center',
    body: `The building students actually live in between classes: food court, ballroom, meeting rooms, and a glass rotunda that glows across the lawn after dark. Most of campus passes through it at some point on a Tuesday.`,
    cam: at('hendrix', -125, 52, -40),
  },
  watt: {
    title: 'Watt Family Innovation Center',
    kicker: 'Modern Campus',
    year: 'Opened 2016',
    tour: 'Watt Center',
    body: `Glass, orange banding and wall-to-wall screens, right beside the library. Built for the kind of teaching that involves six teams, four whiteboards and a live data feed, it is the sharpest contrast on campus to the brick and slate a few hundred feet away.`,
    cam: at('watt', -35, 56, -100, 15),
  },
  littlejohn: {
    title: 'Littlejohn Coliseum',
    kicker: 'Basketball',
    year: 'Rebuilt and reopened 2016',
    tour: 'Littlejohn',
    body: `The basketball arena out on Perimeter Road, west of the stadium — gutted to its shell and rebuilt for the 2016 season. Roughly nine thousand seats packed tight enough that the noise has nowhere to go but back down onto the floor.`,
    cam: at('littlejohn', 40, 96, 155, 15),
  },
  amphitheater: {
    title: 'The Amphitheater',
    kicker: 'Outdoor Bowl',
    year: '',
    tour: 'Amphitheater',
    body: `Concentric rings of stone benches on the slope between the library and Bowman. Pep rallies, outdoor lectures, a cappella groups and anyone who wants a set of stairs to sit on with their lunch.`,
    cam: at('amphitheater', 85, 40, -35, 6),
  },
  carillon: {
    title: 'Carillon Garden',
    kicker: 'Bells',
    year: '',
    tour: 'Carillon',
    body: `A stone tower and a garden of class-gift plantings between Tillman and the library. The bells mark the hours across the academic core and, on the right afternoons, work their way through the alma mater.`,
    cam: at('carillon', 0, 32, -52),
  },
  paw: {
    title: 'The Tiger Paw',
    kicker: 'Mark of the Tigers',
    year: 'Adopted 1970',
    tour: 'Tiger Paw',
    body: `Drawn from a cast of a real Bengal tiger's print, the paw replaced a generic tiger head in 1970 and now covers everything from helmets to the state's highways. It is canted about thirty degrees to the right — the tilt is deliberate, and getting it straight is a reliable way to annoy an alumnus.`,
    cam: { pos: V(0, 36, 16), target: V(0, 0, -32) },
  },
  campus: {
    title: 'Clemson University',
    kicker: 'Upstate South Carolina',
    year: 'Chartered 1889 · Opened 1893',
    tour: 'Overview',
    body: `Founded on Thomas Green Clemson's bequest of the Fort Hill estate, the campus sits on a peninsula of the Blue Ridge foothills between Lake Hartwell and the mountains. The ground under you is the real thing — satellite imagery with the landmarks modeled in place on it. Death Valley due west, College Avenue running north into town, and a clock tower keeping time over it all.`,
    cam: { pos: V(430, 400, 880), target: V(-120, 10, 60) },
  },
};

export const TOUR_ORDER = [
  'campus', 'tillman', 'bowman', 'stadium', 'hill', 'rock',
  'esso', 'tigertown', 'cooper', 'pond', 'forthill', 'littlejohn',
];
