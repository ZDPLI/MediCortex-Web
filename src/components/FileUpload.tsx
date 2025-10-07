import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Upload, X, FileText, Image, File } from 'lucide-react';
import { toast } from 'sonner';

export interface UploadedFile {
  id: string;
  name: string;
  type: string;
  size: number;
  content: string; // base64 for images, text content for docs
  preview?: string; // for images
}

interface FileUploadProps {
  onFilesChange: (files: UploadedFile[]) => void;
  files: UploadedFile[];
  maxFiles?: number;
  acceptedTypes?: string[];
}

export default function FileUpload({ 
  onFilesChange, 
  files, 
  maxFiles = 5,
  acceptedTypes = ['image/*', '.pdf', '.docx', '.doc', '.txt']
}: FileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return <Image className="h-4 w-4" />;
    if (type.includes('pdf')) return <FileText className="h-4 w-4 text-red-500" />;
    if (type.includes('word') || type.includes('document')) return <FileText className="h-4 w-4 text-blue-500" />;
    return <File className="h-4 w-4" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const processFile = async (file: File): Promise<UploadedFile | null> => {
    try {
      const fileId = Math.random().toString(36).substring(7);
      
      if (file.type.startsWith('image/')) {
        // Handle images
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const content = e.target?.result as string;
            resolve({
              id: fileId,
              name: file.name,
              type: file.type,
              size: file.size,
              content: content.split(',')[1], // base64 without data:image/jpeg;base64,
              preview: content
            });
          };
          reader.readAsDataURL(file);
        });
      } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        // Handle PDFs
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = async (e) => {
            const arrayBuffer = e.target?.result as ArrayBuffer;
            const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
            
            resolve({
              id: fileId,
              name: file.name,
              type: 'application/pdf',
              size: file.size,
              content: base64
            });
          };
          reader.readAsArrayBuffer(file);
        });
      } else if (file.type.includes('word') || file.type.includes('document') || 
                 file.name.toLowerCase().endsWith('.docx') || file.name.toLowerCase().endsWith('.doc')) {
        // Handle Word documents
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = async (e) => {
            const arrayBuffer = e.target?.result as ArrayBuffer;
            const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
            
            resolve({
              id: fileId,
              name: file.name,
              type: file.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              size: file.size,
              content: base64
            });
          };
          reader.readAsArrayBuffer(file);
        });
      } else if (file.type === 'text/plain') {
        // Handle text files
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            resolve({
              id: fileId,
              name: file.name,
              type: file.type,
              size: file.size,
              content: e.target?.result as string
            });
          };
          reader.readAsText(file);
        });
      }
      
      return null;
    } catch (error) {
      console.error('Error processing file:', error);
      toast.error(`Ошибка обработки файла ${file.name}`);
      return null;
    }
  };

  const handleFileSelect = async (selectedFiles: FileList) => {
    if (files.length + selectedFiles.length > maxFiles) {
      toast.error(`Максимум ${maxFiles} файлов`);
      return;
    }

    setIsProcessing(true);
    const newFiles: UploadedFile[] = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      
      // Check file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`Файл ${file.name} слишком большой (макс. 10MB)`);
        continue;
      }

      const processedFile = await processFile(file);
      if (processedFile) {
        newFiles.push(processedFile);
      }
    }

    onFilesChange([...files, ...newFiles]);
    setIsProcessing(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      handleFileSelect(droppedFiles);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const removeFile = (fileId: string) => {
    onFilesChange(files.filter(f => f.id !== fileId));
  };

  return (
    <div className="space-y-3">
      {/* Upload Area */}
      <Card 
        className="border-2 border-dashed cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <CardContent className="p-6 text-center">
          <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-600 mb-1">
            Загрузите изображения, PDF или Word документы
          </p>
          <p className="text-xs text-gray-400">
            Перетащите файлы сюда или нажмите для выбора (макс. {maxFiles} файлов, до 10MB каждый)
          </p>
          {isProcessing && (
            <div className="mt-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-xs text-gray-500 mt-1">Обработка файлов...</p>
            </div>
          )}
        </CardContent>
      </Card>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={acceptedTypes.join(',')}
        onChange={(e) => e.target.files && handleFileSelect(e.target.files)}
        className="hidden"
      />

      {/* Uploaded Files */}
      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700">Загруженные файлы:</p>
          <div className="space-y-2">
            {files.map((file) => (
              <div key={file.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
                {file.preview ? (
                  <img src={file.preview} alt={file.name} className="h-8 w-8 object-cover rounded" />
                ) : (
                  <div className="h-8 w-8 bg-gray-200 rounded flex items-center justify-center">
                    {getFileIcon(file.type)}
                  </div>
                )}
                
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  <div className="flex gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {formatFileSize(file.size)}
                    </Badge>
                    {file.type.startsWith('image/') && <Badge variant="outline" className="text-xs">Изображение</Badge>}
                    {file.type.includes('pdf') && <Badge variant="outline" className="text-xs">PDF</Badge>}
                    {(file.type.includes('word') || file.type.includes('document')) && <Badge variant="outline" className="text-xs">Word</Badge>}
                  </div>
                </div>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(file.id)}
                  className="h-8 w-8 p-0 hover:bg-red-100"
                >
                  <X className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}