'use client';

import React, { useState } from 'react';
import { X, Download, FileJson, FileCode, Image as ImageIcon } from 'lucide-react';
import { WhiteboardElement } from '@/types/whiteboard';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  elements: WhiteboardElement[];
  isDarkMode: boolean;
}

export default function ExportModal({ isOpen, onClose, title, elements, isDarkMode }: ExportModalProps) {
  const [exportFormat, setExportFormat] = useState<'json' | 'svg' | 'png'>('json');

  if (!isOpen) return null;

  const handleExport = () => {
    const filename = (title || 'whiteboard').toLowerCase().replace(/\s+/g, '-');

    if (exportFormat === 'json') {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ title, elements }, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `${filename}.archdraw.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } else if (exportFormat === 'svg') {
      // Build SVG string
      let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">`;
      svgContent += `<rect width="100%" height="100%" fill="${isDarkMode ? '#18181b' : '#fafafa'}"/>`;
      
      elements.forEach(el => {
        svgContent += `<g transform="translate(${el.x}, ${el.y})">`;
        if (el.type === 'rectangle' || el.type === 'sticky' || el.type === 'server' || el.type === 'db' || el.type === 'cloud' || el.type === 'client' || el.type === 'api') {
          svgContent += `<rect width="${el.width}" height="${el.height}" rx="8" fill="${el.backgroundColor}" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth === 'bold' ? 3 : 1}"/>`;
          if (el.text) {
            svgContent += `<text x="${el.width / 2}" y="${el.height / 2 + 5}" font-family="sans-serif" font-size="${el.fontSize || 14}" fill="${el.strokeColor}" text-anchor="middle">${el.text}</text>`;
          }
        } else if (el.type === 'ellipse') {
          svgContent += `<ellipse cx="${el.width / 2}" cy="${el.height / 2}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${el.backgroundColor}" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth === 'bold' ? 3 : 1}"/>`;
          if (el.text) {
            svgContent += `<text x="${el.width / 2}" y="${el.height / 2 + 5}" font-family="sans-serif" font-size="${el.fontSize || 14}" fill="${el.strokeColor}" text-anchor="middle">${el.text}</text>`;
          }
        }
        svgContent += `</g>`;
      });
      svgContent += `</svg>`;

      const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.download = `${filename}.svg`;
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      URL.revokeObjectURL(url);
    } else if (exportFormat === 'png') {
      // Create canvas image export
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isDarkMode ? '#18181b' : '#fafafa';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        elements.forEach(el => {
          ctx.save();
          ctx.translate(el.x, el.y);
          ctx.fillStyle = el.backgroundColor === 'transparent' ? '#ffffff' : el.backgroundColor;
          ctx.strokeStyle = el.strokeColor;
          ctx.lineWidth = el.strokeWidth === 'bold' ? 3 : 1;

          if (el.type === 'rectangle' || el.type === 'server' || el.type === 'sticky') {
            ctx.beginPath();
            ctx.roundRect(0, 0, el.width, el.height, 8);
            ctx.fill();
            ctx.stroke();

            if (el.text) {
              ctx.fillStyle = el.strokeColor;
              ctx.font = `${el.fontSize || 14}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(el.text, el.width / 2, el.height / 2);
            }
          }
          ctx.restore();
        });

        const dataUrl = canvas.toDataURL('image/png');
        const downloadAnchor = document.createElement('a');
        downloadAnchor.href = dataUrl;
        downloadAnchor.download = `${filename}.png`;
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
      }
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className={`w-full max-w-md rounded-2xl shadow-2xl border p-6 relative ${
        isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-800'
      }`}>
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-lg font-bold mb-1">Export Diagram</h2>
        <p className="text-xs text-zinc-400 mb-6">Choose format to export your whiteboard architecture</p>

        <div className="space-y-3 mb-6">
          <label 
            onClick={() => setExportFormat('json')}
            className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
              exportFormat === 'json'
                ? 'border-indigo-600 bg-indigo-50/10 ring-1 ring-indigo-600'
                : isDarkMode ? 'border-zinc-800 hover:bg-zinc-800/50' : 'border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            <div className="flex items-center space-x-3">
              <FileJson className="w-5 h-5 text-indigo-500" />
              <div>
                <p className="font-semibold text-sm">ArchDraw Project (.json)</p>
                <p className="text-xs text-zinc-400">Save full project state to reopen and edit later</p>
              </div>
            </div>
            <input type="radio" checked={exportFormat === 'json'} onChange={() => setExportFormat('json')} className="accent-indigo-600" />
          </label>

          <label 
            onClick={() => setExportFormat('svg')}
            className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
              exportFormat === 'svg'
                ? 'border-indigo-600 bg-indigo-50/10 ring-1 ring-indigo-600'
                : isDarkMode ? 'border-zinc-800 hover:bg-zinc-800/50' : 'border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            <div className="flex items-center space-x-3">
              <FileCode className="w-5 h-5 text-emerald-500" />
              <div>
                <p className="font-semibold text-sm">Scalable Vector Graphics (.svg)</p>
                <p className="text-xs text-zinc-400">High-resolution vector graphic for documentation</p>
              </div>
            </div>
            <input type="radio" checked={exportFormat === 'svg'} onChange={() => setExportFormat('svg')} className="accent-indigo-600" />
          </label>

          <label 
            onClick={() => setExportFormat('png')}
            className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
              exportFormat === 'png'
                ? 'border-indigo-600 bg-indigo-50/10 ring-1 ring-indigo-600'
                : isDarkMode ? 'border-zinc-800 hover:bg-zinc-800/50' : 'border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            <div className="flex items-center space-x-3">
              <ImageIcon className="w-5 h-5 text-amber-500" />
              <div>
                <p className="font-semibold text-sm">PNG Image (.png)</p>
                <p className="text-xs text-zinc-400">Raster image for presentations and Slack</p>
              </div>
            </div>
            <input type="radio" checked={exportFormat === 'png'} onChange={() => setExportFormat('png')} className="accent-indigo-600" />
          </label>
        </div>

        <div className="flex justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            className="flex items-center space-x-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow-md transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Export File</span>
          </button>
        </div>
      </div>
    </div>
  );
}
