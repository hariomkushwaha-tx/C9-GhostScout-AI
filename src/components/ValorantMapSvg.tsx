import React from 'react';
import { ValorantMapId } from '../types/scouting';

interface ValorantMapSvgProps {
  mapId: ValorantMapId;
}

export const ValorantMapSvg: React.FC<ValorantMapSvgProps> = ({ mapId }) => {
  const renderCoordinateTicks = () => (
    <g className="font-mono text-[9px] fill-neutral-400 dark:fill-neutral-600 select-none">
      {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((col, i) => (
        <text key={col} x={125 + i * 105} y={32} textAnchor="middle">
          {col}
        </text>
      ))}
      {[1, 2, 3, 4, 5, 6, 7, 8].map((row, i) => (
        <text key={row} x={30} y={115 + i * 105} textAnchor="middle">
          {row}
        </text>
      ))}
    </g>
  );

  if (mapId === 'ascent') {
    return (
      <g className="select-none">
        <defs>
          <pattern id="grid-ascent" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(100,116,139,0.08)" strokeWidth="1" />
          </pattern>
          <pattern id="hatch-ascent" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(100,116,139,0.22)" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1000" height="920" className="fill-[#F8FAFC] dark:fill-[#080A0F]" />
        <rect x="45" y="45" width="910" height="845" fill="url(#grid-ascent)" className="stroke-slate-200 dark:stroke-[#171B24]" strokeWidth="1" />
        {renderCoordinateTicks()}

        <path
          d="M 140 195 L 330 195 L 330 85 L 670 85 L 670 180 L 855 180 L 855 770 L 660 770 L 660 865 L 350 865 L 350 780 L 155 780 L 155 460 L 140 460 Z"
          className="fill-slate-200 dark:fill-[#0D1017] stroke-slate-400 dark:stroke-[#232936]"
          strokeWidth="2"
        />

        <path
          d="M 340 92 L 660 92 L 660 188 L 565 188 L 565 245 L 435 245 L 435 188 L 340 188 Z"
          className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]"
          strokeWidth="1.5"
        />

        <path
          d="M 150 205 L 365 205 L 365 390 L 292 390 L 292 470 L 170 470 L 170 350 L 150 350 Z"
          className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]"
          strokeWidth="1.75"
        />
        <rect x="165" y="218" width="95" height="44" fill="url(#hatch-ascent)" className="stroke-slate-500 dark:stroke-[#475569]" strokeWidth="1" />

        <path
          d="M 165 470 L 285 470 L 285 690 L 360 690 L 360 770 L 165 770 Z"
          className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]"
          strokeWidth="1.5"
        />

        <path
          d="M 292 295 L 445 295 L 445 395 L 365 395 L 365 365 L 292 365 Z"
          className="fill-white dark:fill-[#181E29] stroke-slate-500 dark:stroke-[#3B4659]"
          strokeWidth="1.5"
        />
        <line x1="365" y1="315" x2="365" y2="355" stroke="#0077CC" strokeWidth="3" />

        <path
          d="M 445 245 L 620 245 L 620 385 L 580 385 L 580 575 L 415 575 L 415 395 L 445 395 Z"
          className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]"
          strokeWidth="1.5"
        />
        <path d="M 530 250 L 615 250 L 615 415 L 545 415 L 545 335 L 530 335 Z" fill="url(#hatch-ascent)" className="stroke-slate-500 dark:stroke-[#3B4659]" strokeWidth="1" />

        <path
          d="M 620 188 L 842 188 L 842 420 L 620 420 L 620 385 L 650 385 L 650 315 L 620 315 Z"
          className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]"
          strokeWidth="1.75"
        />
        <rect x="655" y="195" width="145" height="58" fill="url(#hatch-ascent)" className="stroke-slate-500 dark:stroke-[#475569]" strokeWidth="1" />
        <line x1="650" y1="330" x2="650" y2="375" stroke="#0077CC" strokeWidth="3" />

        <path
          d="M 710 420 L 838 420 L 838 760 L 660 760 L 660 645 L 710 645 Z"
          className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]"
          strokeWidth="1.5"
        />
        <rect x="782" y="425" width="52" height="55" className="fill-slate-200 dark:fill-[#10141D] stroke-slate-500 dark:stroke-[#364152]" strokeWidth="1" />

        <path
          d="M 360 690 L 660 690 L 660 855 L 360 855 Z"
          className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]"
          strokeWidth="1.5"
        />
        <path d="M 465 575 L 580 575 L 580 690 L 465 690 Z" className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]" strokeWidth="1.5" />

        <rect x="705" y="295" width="38" height="38" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
        <rect x="768" y="340" width="32" height="32" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
        <rect x="210" y="280" width="46" height="36" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
        <rect x="255" y="325" width="22" height="22" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
        <rect x="495" y="420" width="36" height="44" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />

        <rect x="682" y="258" width="126" height="122" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />
        <rect x="180" y="268" width="132" height="105" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />

        <g className="font-mono text-[10px] fill-neutral-500 dark:fill-neutral-500" textAnchor="middle">
          <text x="500" y="138">DEFENDER SPAWN</text>
          <text x="510" y="782">ATTACKER SPAWN</text>
          <text x="745" y="228" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">A SITE</text>
          <text x="235" y="242" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">B SITE</text>
          <text x="646" y="358" className="fill-neutral-800 dark:fill-neutral-300">TREE</text>
          <text x="578" y="310">CATWALK</text>
          <text x="372" y="345">MARKET</text>
          <text x="498" y="512">MID</text>
          <text x="808" y="456" className="text-[9px]">WINE</text>
          <text x="772" y="560">A MAIN</text>
          <text x="225" y="565">B MAIN</text>
        </g>
      </g>
    );
  }

  if (mapId === 'haven') {
    return (
      <g className="select-none">
        <defs>
          <pattern id="grid-haven" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(100,116,139,0.08)" strokeWidth="1" />
          </pattern>
          <pattern id="hatch-haven" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(100,116,139,0.22)" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1000" height="920" className="fill-[#F8FAFC] dark:fill-[#080A0F]" />
        <rect x="45" y="45" width="910" height="845" fill="url(#grid-haven)" className="stroke-slate-200 dark:stroke-[#171B24]" strokeWidth="1" />
        {renderCoordinateTicks()}

        <path d="M 380 120 L 640 120 L 640 230 L 380 230 Z" className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]" strokeWidth="1.5" />
        <path d="M 140 210 L 320 210 L 320 405 L 140 405 Z" className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]" strokeWidth="1.75" />
        <path d="M 175 405 L 275 405 L 275 745 L 175 745 Z" className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]" strokeWidth="1.5" />
        <path d="M 320 290 L 430 290 L 430 480 L 320 480 Z" className="fill-white dark:fill-[#181E29] stroke-slate-500 dark:stroke-[#3B4659]" strokeWidth="1.5" />
        <line x1="350" y1="480" x2="400" y2="480" stroke="#0077CC" strokeWidth="3" />
        <path d="M 430 245 L 595 245 L 595 400 L 430 400 Z" className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]" strokeWidth="1.75" />
        <path d="M 430 400 L 605 400 L 605 630 L 390 630 L 390 480 L 430 480 Z" className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]" strokeWidth="1.5" />
        <path d="M 595 215 L 860 215 L 860 390 L 665 390 L 665 330 L 595 330 Z" className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]" strokeWidth="1.75" />
        <rect x="710" y="218" width="135" height="45" fill="url(#hatch-haven)" className="stroke-slate-500 dark:stroke-[#475569]" strokeWidth="1" />
        <path d="M 675 390 L 845 390 L 845 730 L 675 730 Z" className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]" strokeWidth="1.5" />
        <path d="M 240 695 L 775 695 L 775 845 L 240 845 Z" className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]" strokeWidth="1.5" />

        <rect x="205" y="290" width="44" height="44" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
        <rect x="492" y="305" width="42" height="36" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
        <rect x="750" y="285" width="42" height="42" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />

        <rect x="165" y="245" width="125" height="120" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />
        <rect x="455" y="265" width="115" height="105" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />
        <rect x="705" y="240" width="125" height="120" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />

        <g className="font-mono text-[10px] fill-neutral-500" textAnchor="middle">
          <text x="510" y="175">DEFENDER SPAWN</text>
          <text x="510" y="785">ATTACKER SPAWN</text>
          <text x="230" y="232" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">C SITE</text>
          <text x="512" y="262" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">B SITE</text>
          <text x="775" y="236" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">A SITE</text>
          <text x="225" y="545">C LONG</text>
          <text x="375" y="385">GARAGE</text>
          <text x="515" y="520">MID GRASS</text>
          <text x="720" y="510">A SHORT</text>
          <text x="805" y="510">A LONG</text>
        </g>
      </g>
    );
  }

  return (
    <g className="select-none">
      <defs>
        <pattern id="grid-lotus" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(100,116,139,0.08)" strokeWidth="1" />
        </pattern>
        <pattern id="hatch-lotus" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(100,116,139,0.22)" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="1000" height="920" className="fill-[#F8FAFC] dark:fill-[#080A0F]" />
      <rect x="45" y="45" width="910" height="845" fill="url(#grid-lotus)" className="stroke-slate-200 dark:stroke-[#171B24]" strokeWidth="1" />
      {renderCoordinateTicks()}

      <path d="M 350 115 L 670 115 L 670 225 L 350 225 Z" className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]" strokeWidth="1.5" />
      <path d="M 155 210 L 370 210 L 370 390 L 155 390 Z" className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]" strokeWidth="1.75" />
      <rect x="165" y="216" width="110" height="44" fill="url(#hatch-lotus)" className="stroke-slate-500 dark:stroke-[#475569]" strokeWidth="1" />
      <path d="M 175 390 L 345 390 L 345 695 L 175 695 Z" className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]" strokeWidth="1.5" />
      <circle cx="405" cy="435" r="26" fill="rgba(0,119,204,0.08)" stroke="#0077CC" strokeWidth="1.8" strokeDasharray="4 3" />
      <path d="M 420 265 L 610 265 L 610 475 L 420 475 Z" className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]" strokeWidth="1.75" />
      <path d="M 445 475 L 585 475 L 585 675 L 445 675 Z" className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]" strokeWidth="1.5" />
      <path d="M 660 225 L 855 225 L 855 410 L 660 410 Z" className="fill-white dark:fill-[#1B212C] stroke-slate-600 dark:stroke-[#475569]" strokeWidth="1.75" />
      <path d="M 685 410 L 835 410 L 835 715 L 685 715 Z" className="fill-slate-50 dark:fill-[#141923] stroke-slate-500 dark:stroke-[#2E3748]" strokeWidth="1.5" />
      <path d="M 225 695 L 795 695 L 795 840 L 225 840 Z" className="fill-slate-100 dark:fill-[#171C26] stroke-slate-500 dark:stroke-[#364152]" strokeWidth="1.5" />

      <circle cx="515" cy="365" r="22" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
      <rect x="235" y="280" width="44" height="38" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />
      <rect x="735" y="290" width="46" height="40" className="fill-slate-300 dark:fill-[#2A3241] stroke-slate-600 dark:stroke-[#64748B]" strokeWidth="1.2" />

      <rect x="180" y="235" width="145" height="120" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />
      <rect x="445" y="295" width="140" height="145" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />
      <rect x="685" y="250" width="135" height="125" fill="rgba(0,119,204,0.06)" stroke="rgba(0,119,204,0.5)" strokeWidth="1.2" strokeDasharray="5 4" />

      <g className="font-mono text-[10px] fill-neutral-500" textAnchor="middle">
        <text x="510" y="170">DEFENDER SPAWN</text>
        <text x="510" y="780">ATTACKER SPAWN</text>
        <text x="262" y="230" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">A SITE</text>
        <text x="515" y="288" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">B PILLARS</text>
        <text x="755" y="246" className="fill-neutral-950 dark:fill-neutral-200 font-semibold text-[12px]">C SITE</text>
        <text x="260" y="510">A RUBBLE</text>
        <text x="405" y="476" className="fill-[#0077CC] dark:fill-[#38BDF8] text-[9px]">ROTATING DOOR</text>
        <text x="515" y="580">B MAIN</text>
        <text x="760" y="535">C MOUND</text>
      </g>
    </g>
  );
};
