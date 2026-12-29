import type { Locale } from '../utils/preferences';
import type { AIModuleId } from './types';

export interface AIDictionary {
  brandName: string;
  tagline: string;
  backToHub: string;
  settings: string;
  missingKeyTitle: string;
  missingKeyBody: string;
  localNotice: string;
  modules: Record<AIModuleId, { label: string; shortLabel: string; description: string }>;
  chat: {
    newChat: string;
    searchHistory: string;
    noHistory: string;
    emptyTitle: string;
    emptySubtitle: string;
    placeholder: string;
    send: string;
    stop: string;
    copy: string;
    copied: string;
    regenerate: string;
    rename: string;
    delete: string;
    exportMd: string;
    backupJson: string;
    restoreJson: string;
    attachFile: string;
    saveToCreations: string;
    saved: string;
    prompts: string[];
  };
  image: {
    title: string;
    subtitle: string;
    modeLabel: string;
    promptLabel: string;
    promptPlaceholder: string;
    negativeLabel: string;
    negativePlaceholder: string;
    styleLabel: string;
    modelLabel: string;
    aspectRatioLabel: string;
    qualityLabel: string;
    countLabel: string;
    refImageLabel: string;
    uploadRef: string;
    clearRef: string;
    generate: string;
    generating: string;
    paidNotice: string;
    download: string;
    save: string;
    emptyState: string;
  };
  video: {
    title: string;
    subtitle: string;
    modeLabel: string;
    promptLabel: string;
    promptPlaceholder: string;
    refImageLabel: string;
    uploadRef: string;
    aspectRatioLabel: string;
    durationLabel: string;
    resolutionLabel: string;
    generate: string;
    pollingLabel: string;
    operationIdLabel: string;
    elapsedLabel: string;
    paidNotice: string;
    download: string;
    saveMeta: string;
    storageHint: string;
    emptyState: string;
    resetJob: string;
  };
  document: {
    title: string;
    subtitle: string;
    uploadTitle: string;
    uploadHint: string;
    privacyNotice: string;
    extractedPreview: string;
    actions: {
      summarize: string;
      explain: string;
      questions: string;
      learningMaterial: string;
      extract: string;
    };
    questionPlaceholder: string;
    ask: string;
    clearDoc: string;
    exportResult: string;
    saveResult: string;
    sourceNote: string;
    emptyState: string;
  };
  voice: {
    title: string;
    subtitle: string;
    sttTitle: string;
    ttsTitle: string;
    convoTitle: string;
    startRecording: string;
    stopRecording: string;
    uploadAudio: string;
    liveMicBrowser: string;
    transcribeAI: string;
    textToReadPlaceholder: string;
    voiceLabel: string;
    langLabel: string;
    styleLabel: string;
    stylePlaceholder: string;
    speakBrowser: string;
    generateGeminiAudio: string;
    pause: string;
    resume: string;
    stop: string;
    downloadAudio: string;
    saveAudio: string;
    convoHint: string;
    convoSend: string;
  };
  creations: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    all: string;
    conversation: string;
    image: string;
    video: string;
    document: string;
    audio: string;
    exportBackup: string;
    importBackup: string;
    clearAll: string;
    confirmClear: string;
    localDisclosure: string;
    emptyTitle: string;
    emptyBody: string;
    preview: string;
    rename: string;
    delete: string;
    download: string;
    close: string;
  };
  settingsModal: {
    title: string;
    subtitle: string;
    chatModel: string;
    imageModel: string;
    videoModel: string;
    ttsModel: string;
    transcribeModel: string;
    thinkingLevel: string;
    systemInstruction: string;
    systemInstructionPlaceholder: string;
    paidBadge: string;
    freeTierBadge: string;
    apiNote: string;
    done: string;
  };
}

export const AI_I18N: Record<Locale, AIDictionary> = {
  id: {
    brandName: 'EDUZONE AI',
    tagline: 'One Platform. Unlimited Possibilities.',
    backToHub: 'Kembali ke EduZone Hub',
    settings: 'Pengaturan Model',
    missingKeyTitle: 'Kredensial AI Server Belum Dikonfigurasi',
    missingKeyBody:
      'Fitur Gemini server-side memerlukan GEMINI_API_KEY di environment variable server. Mode lokal (browser TTS/STT dan My Creations) tetap dapat digunakan.',
    localNotice: 'Data tersimpan lokal di browser ini (tanpa login & tanpa sinkronisasi cloud).',
    modules: {
      chat: {
        label: 'AI Chat',
        shortLabel: 'Chat',
        description: 'Percakapan streaming real-time dengan Markdown, kode, tabel, dan matematika.',
      },
      image: {
        label: 'Image Studio',
        shortLabel: 'Gambar',
        description: 'Buat, edit, dan kembangkan ilustrasi AI berkualitas tinggi.',
      },
      video: {
        label: 'Video Studio',
        shortLabel: 'Video',
        description: 'Generasi video asinkron dengan pelacakan status dan unduhan.',
      },
      document: {
        label: 'Document AI',
        shortLabel: 'Dokumen',
        description: 'Analisis PDF, DOCX, dan TXT menjadi ringkasan, soal, dan materi.',
      },
      voice: {
        label: 'Voice AI',
        shortLabel: 'Suara',
        description: 'Speech-to-Text, Text-to-Speech, dan mode percakapan suara.',
      },
      creations: {
        label: 'My Creations',
        shortLabel: 'Koleksi',
        description: 'Pustaka karya lokal berbasis IndexedDB dengan backup & restore.',
      },
    },
    chat: {
      newChat: 'Percakapan Baru',
      searchHistory: 'Cari riwayat chat...',
      noHistory: 'Belum ada riwayat percakapan.',
      emptyTitle: 'Mulai berkarya dan belajar bersama EduZone AI',
      emptySubtitle:
        'Tanyakan materi pelajaran, buat rencana mengajar, tulis kode, atau lampirkan gambar dan dokumen.',
      placeholder: 'Tulis pesan Anda... (Enter kirim, Shift+Enter baris baru)',
      send: 'Kirim',
      stop: 'Hentikan',
      copy: 'Salin',
      copied: 'Tersalin',
      regenerate: 'Ulangi',
      rename: 'Ganti nama',
      delete: 'Hapus',
      exportMd: 'Ekspor Markdown',
      backupJson: 'Backup JSON',
      restoreJson: 'Pulihkan',
      attachFile: 'Lampirkan file',
      saveToCreations: 'Simpan ke Koleksi',
      saved: 'Tersimpan',
      prompts: [
        'Buat modul singkat tentang fotosintesis untuk siswa SMP beserta tabel perbandingan reaksi terang & gelap.',
        'Tuliskan contoh rumus persamaan kuadrat dalam LaTeX dan jelaskan langkah penyelesaiannya.',
        'Buatkan 5 ide aktivitas pembelajaran interaktif berbasis proyek untuk mata pelajaran Bahasa Indonesia.',
        'Tulis fungsi TypeScript sederhana untuk menghitung rata-rata nilai dan jelaskan kompleksitasnya.',
      ],
    },
    image: {
      title: 'AI Image Studio',
      subtitle: 'Hasilkan ilustrasi edukatif, desain karakter, poster, dan penyuntingan gambar dengan Gemini Image.',
      modeLabel: 'Mode Kreasi',
      promptLabel: 'Prompt Gambar',
      promptPlaceholder: 'Deskripsikan gambar yang ingin Anda buat atau ubah secara detail...',
      negativeLabel: 'Negative Prompt (opsional)',
      negativePlaceholder: 'Contoh: teks buram, watermark, distorsi anatomi',
      styleLabel: 'Gaya Visual',
      modelLabel: 'Model Gambar',
      aspectRatioLabel: 'Rasio Aspek',
      qualityLabel: 'Resolusi',
      countLabel: 'Jumlah Gambar',
      refImageLabel: 'Gambar Referensi (opsional / untuk Edit & Variasi)',
      uploadRef: 'Pilih Gambar',
      clearRef: 'Hapus',
      generate: 'Buat Gambar',
      generating: 'Memproses gambar...',
      paidNotice:
        'Model generasi gambar Gemini memerlukan GEMINI_API_KEY dengan akses berbayar (billing aktif). Tidak ada gambar contoh palsu yang ditampilkan.',
      download: 'Unduh',
      save: 'Simpan ke My Creations',
      emptyState: 'Belum ada gambar dihasilkan. Masukkan prompt di panel kiri untuk memulai.',
    },
    video: {
      title: 'AI Video Studio',
      subtitle: 'Buat video edukasi, animasi cerita, dan visual sinematik dengan arsitektur asinkron nyata.',
      modeLabel: 'Jenis Video',
      promptLabel: 'Prompt Video',
      promptPlaceholder: 'Deskripsikan adegan, pergerakan kamera, suasana cahaya, dan aksi utama...',
      refImageLabel: 'Gambar Referensi (Image to Video)',
      uploadRef: 'Unggah Gambar Referensi',
      aspectRatioLabel: 'Rasio Aspek',
      durationLabel: 'Durasi',
      resolutionLabel: 'Resolusi',
      generate: 'Mulai Generasi Video',
      pollingLabel: 'Menunggu hasil asli dari server Gemini (tanpa progres palsu)...',
      operationIdLabel: 'Operation ID',
      elapsedLabel: 'Waktu berjalan',
      paidNotice:
        'Generasi video Gemini Omni Flash memerlukan GEMINI_API_KEY dengan billing aktif pada endpoint v1beta.',
      download: 'Unduh Video',
      saveMeta: 'Simpan Metadata ke My Creations',
      storageHint:
        'Demi menjaga performa browser, unduh file video berukuran besar langsung ke perangkat Anda. My Creations menyimpan metadata dan prompt.',
      emptyState: 'Belum ada pekerjaan video aktif. Atur parameter di kiri lalu klik Mulai Generasi Video.',
      resetJob: 'Buat Video Lain',
    },
    document: {
      title: 'Document AI',
      subtitle: 'Unggah dokumen PDF, DOCX, atau TXT untuk diringkas, dijelaskan, dan dijadikan latihan soal.',
      uploadTitle: 'Pilih Dokumen (PDF, DOCX, TXT, MD, CSV)',
      uploadHint: 'Dokumen DOCX dan TXT diekstrak langsung di browser. File PDF dikirim tervalidasi ke server.',
      privacyNotice:
        'Saat Anda menjalankan analisis AI, isi dokumen dikirim ke server backend menuju Google Gemini API.',
      extractedPreview: 'Pratinjau Konten Dokumen',
      actions: {
        summarize: 'Ringkas',
        explain: 'Jelaskan Konsep Sulit',
        questions: 'Buat Latihan Soal',
        learningMaterial: 'Buat Materi Belajar',
        extract: 'Rapikan Teks',
      },
      questionPlaceholder: 'Ajukan pertanyaan spesifik tentang dokumen ini...',
      ask: 'Tanyakan',
      clearDoc: 'Ganti Dokumen',
      exportResult: 'Ekspor Hasil',
      saveResult: 'Simpan ke Koleksi',
      sourceNote:
        'Jawaban membedakan secara jelas antara informasi Berdasarkan Dokumen dan Pengetahuan Umum AI.',
      emptyState: 'Unggah dokumen di atas untuk mulai meringkas atau bertanya.',
    },
    voice: {
      title: 'Voice AI',
      subtitle: 'Ubah suara ke teks, baca teks dengan suara alami, dan lakukan tanya jawab suara.',
      sttTitle: 'Speech to Text (Suara ke Teks)',
      ttsTitle: 'Text to Speech (Teks ke Suara)',
      convoTitle: 'Percakapan Suara Cepat',
      startRecording: 'Rekam Suara',
      stopRecording: 'Hentikan Rekaman',
      uploadAudio: 'Unggah Audio',
      liveMicBrowser: 'Dikte Live (Browser)',
      transcribeAI: 'Transkripsi dengan Gemini',
      textToReadPlaceholder: 'Masukkan teks berbahasa Indonesia atau Inggris untuk dibacakan...',
      voiceLabel: 'Pilihan Suara',
      langLabel: 'Bahasa',
      styleLabel: 'Gaya Bicara (opsional, Gemini TTS)',
      stylePlaceholder: 'Contoh: Guru ramah, jelas, tempo sedang',
      speakBrowser: 'Putar via Browser',
      generateGeminiAudio: 'Buat Audio Gemini (WAV)',
      pause: 'Jeda',
      resume: 'Lanjutkan',
      stop: 'Hentikan',
      downloadAudio: 'Unduh WAV',
      saveAudio: 'Simpan ke Koleksi',
      convoHint: 'Gunakan dikte suara atau ketik pesan singkat lalu dengarkan balasan AI secara langsung.',
      convoSend: 'Kirim & Bacakan Balasan',
    },
    creations: {
      title: 'My Creations',
      subtitle: 'Pustaka lokal untuk menyimpan percakapan, gambar, metadata video, dokumen, dan audio.',
      searchPlaceholder: 'Cari judul atau prompt...',
      all: 'Semua',
      conversation: 'Percakapan',
      image: 'Gambar',
      video: 'Video',
      document: 'Dokumen',
      audio: 'Audio',
      exportBackup: 'Ekspor Backup',
      importBackup: 'Impor Backup',
      clearAll: 'Hapus Semua Data',
      confirmClear: 'Yakin ingin menghapus seluruh percakapan dan karya lokal di browser ini?',
      localDisclosure:
        'Semua karya disimpan secara lokal di IndexedDB browser perangkat ini. Tidak ada sinkronisasi otomatis antar perangkat—gunakan Ekspor Backup secara berkala.',
      emptyTitle: 'Belum ada karya tersimpan',
      emptyBody: 'Simpan percakapan, gambar, analisis dokumen, metadata video, atau audio dari modul lain.',
      preview: 'Pratinjau',
      rename: 'Ganti Nama',
      delete: 'Hapus',
      download: 'Unduh',
      close: 'Tutup',
    },
    settingsModal: {
      title: 'Pengaturan Model & Sistem',
      subtitle: 'Pilih model aktif per modul. API key selalu disimpan aman di server dan tidak pernah diminta di browser.',
      chatModel: 'Model AI Chat & Dokumen',
      imageModel: 'Model Image Studio',
      videoModel: 'Model Video Studio',
      ttsModel: 'Model Text to Speech',
      transcribeModel: 'Model Transkripsi Audio',
      thinkingLevel: 'Tingkat Penalaran (Thinking Level)',
      systemInstruction: 'Instruksi Sistem Kustom (opsional)',
      systemInstructionPlaceholder: 'Contoh: Selalu jawab dengan bahasa yang sesuai untuk siswa SMA.',
      paidBadge: 'Billing Required',
      freeTierBadge: 'Default / Standard',
      apiNote:
        'Kredensial dikelola melalui variabel lingkungan server (GEMINI_API_KEY). Tidak ada kolom API key di antarmuka web.',
      done: 'Selesai',
    },
  },
  en: {
    brandName: 'EDUZONE AI',
    tagline: 'One Platform. Unlimited Possibilities.',
    backToHub: 'Back to EduZone Hub',
    settings: 'Model Settings',
    missingKeyTitle: 'Server AI Credentials Not Configured',
    missingKeyBody:
      'Server-side Gemini features require GEMINI_API_KEY in server environment variables. Local browser features (browser TTS/STT and My Creations) remain available.',
    localNotice: 'Stored locally in this browser (no login, no automatic cloud sync).',
    modules: {
      chat: {
        label: 'AI Chat',
        shortLabel: 'Chat',
        description: 'Real-time streaming chat with Markdown, code blocks, tables, and math.',
      },
      image: {
        label: 'Image Studio',
        shortLabel: 'Images',
        description: 'Generate, edit, and refine high-quality AI illustrations.',
      },
      video: {
        label: 'Video Studio',
        shortLabel: 'Video',
        description: 'Async video generation with live operation polling and download.',
      },
      document: {
        label: 'Document AI',
        shortLabel: 'Docs',
        description: 'Analyze PDF, DOCX, and TXT files into summaries, quizzes, and notes.',
      },
      voice: {
        label: 'Voice AI',
        shortLabel: 'Voice',
        description: 'Speech-to-Text, Text-to-Speech, and quick voice conversations.',
      },
      creations: {
        label: 'My Creations',
        shortLabel: 'Library',
        description: 'Local IndexedDB library with backup, restore, and previews.',
      },
    },
    chat: {
      newChat: 'New Chat',
      searchHistory: 'Search history...',
      noHistory: 'No conversations yet.',
      emptyTitle: 'Create and learn with EduZone AI',
      emptySubtitle:
        'Ask academic questions, plan lessons, write code, or attach images and documents.',
      placeholder: 'Type your message... (Enter to send, Shift+Enter for new line)',
      send: 'Send',
      stop: 'Stop',
      copy: 'Copy',
      copied: 'Copied',
      regenerate: 'Regenerate',
      rename: 'Rename',
      delete: 'Delete',
      exportMd: 'Export Markdown',
      backupJson: 'Backup JSON',
      restoreJson: 'Restore',
      attachFile: 'Attach file',
      saveToCreations: 'Save to Library',
      saved: 'Saved',
      prompts: [
        'Create a concise photosynthesis lesson with a comparison table of light and dark reactions.',
        'Show the quadratic formula in LaTeX and walk through solving an example step by step.',
        'Suggest 5 interactive project-based learning activities for high school language classes.',
        'Write a clean TypeScript function to compute mean and median, and explain its complexity.',
      ],
    },
    image: {
      title: 'AI Image Studio',
      subtitle: 'Generate educational illustrations, character designs, posters, and edits via Gemini Image.',
      modeLabel: 'Creation Mode',
      promptLabel: 'Image Prompt',
      promptPlaceholder: 'Describe the image you want to create or edit in detail...',
      negativeLabel: 'Negative Prompt (optional)',
      negativePlaceholder: 'Example: blurry text, watermark, distorted hands',
      styleLabel: 'Visual Style',
      modelLabel: 'Image Model',
      aspectRatioLabel: 'Aspect Ratio',
      qualityLabel: 'Resolution',
      countLabel: 'Image Count',
      refImageLabel: 'Reference Image (optional / for Edit & Variations)',
      uploadRef: 'Choose Image',
      clearRef: 'Clear',
      generate: 'Generate Image',
      generating: 'Generating image...',
      paidNotice:
        'Gemini image generation models require a billing-enabled server GEMINI_API_KEY. No placeholder or fake images are ever shown.',
      download: 'Download',
      save: 'Save to My Creations',
      emptyState: 'No images generated yet. Enter a prompt on the left to start.',
    },
    video: {
      title: 'AI Video Studio',
      subtitle: 'Create educational videos, animated stories, and cinematic clips with real async processing.',
      modeLabel: 'Video Type',
      promptLabel: 'Video Prompt',
      promptPlaceholder: 'Describe the scene, camera movement, lighting, and primary action...',
      refImageLabel: 'Reference Image (Image to Video)',
      uploadRef: 'Upload Reference Image',
      aspectRatioLabel: 'Aspect Ratio',
      durationLabel: 'Duration',
      resolutionLabel: 'Resolution',
      generate: 'Start Video Generation',
      pollingLabel: 'Polling real Gemini server job status (no simulated progress)...',
      operationIdLabel: 'Operation ID',
      elapsedLabel: 'Elapsed time',
      paidNotice:
        'Gemini Omni Flash video generation requires a billing-enabled server GEMINI_API_KEY on the v1beta API.',
      download: 'Download Video',
      saveMeta: 'Save Metadata to My Creations',
      storageHint:
        'To keep browser storage responsive, download large video files directly to your device. My Creations stores metadata and prompts.',
      emptyState: 'No active video job yet. Configure your prompt and click Start Video Generation.',
      resetJob: 'Create Another Video',
    },
    document: {
      title: 'Document AI',
      subtitle: 'Upload PDF, DOCX, or TXT files to summarize, explain, and generate study materials.',
      uploadTitle: 'Select Document (PDF, DOCX, TXT, MD, CSV)',
      uploadHint: 'DOCX and TXT files are extracted locally in your browser. PDFs are validated and sent securely to the server.',
      privacyNotice:
        'When running AI analysis, document content is sent through your backend to the Google Gemini API.',
      extractedPreview: 'Extracted Content Preview',
      actions: {
        summarize: 'Summarize',
        explain: 'Explain Difficult Concepts',
        questions: 'Generate Questions',
        learningMaterial: 'Create Learning Material',
        extract: 'Organize Text',
      },
      questionPlaceholder: 'Ask a specific question about this document...',
      ask: 'Ask',
      clearDoc: 'Change Document',
      exportResult: 'Export Result',
      saveResult: 'Save to Library',
      sourceNote:
        'Responses clearly separate information From Document versus General AI Knowledge.',
      emptyState: 'Upload a document above to begin analyzing or asking questions.',
    },
    voice: {
      title: 'Voice AI',
      subtitle: 'Convert speech to text, synthesize natural speech, and run quick voice conversations.',
      sttTitle: 'Speech to Text',
      ttsTitle: 'Text to Speech',
      convoTitle: 'Quick Voice Conversation',
      startRecording: 'Record Audio',
      stopRecording: 'Stop Recording',
      uploadAudio: 'Upload Audio',
      liveMicBrowser: 'Live Dictation (Browser)',
      transcribeAI: 'Transcribe with Gemini',
      textToReadPlaceholder: 'Enter Indonesian or English text to read aloud...',
      voiceLabel: 'Voice',
      langLabel: 'Language',
      styleLabel: 'Speaking Style (optional, Gemini TTS)',
      stylePlaceholder: 'Example: Warm teacher, clear pacing',
      speakBrowser: 'Play via Browser',
      generateGeminiAudio: 'Generate Gemini Audio (WAV)',
      pause: 'Pause',
      resume: 'Resume',
      stop: 'Stop',
      downloadAudio: 'Download WAV',
      saveAudio: 'Save to Library',
      convoHint: 'Dictate or type a quick prompt and hear the AI reply read aloud.',
      convoSend: 'Send & Speak Reply',
    },
    creations: {
      title: 'My Creations',
      subtitle: 'Local library for conversations, generated images, video metadata, documents, and audio.',
      searchPlaceholder: 'Search by title or prompt...',
      all: 'All',
      conversation: 'Conversations',
      image: 'Images',
      video: 'Videos',
      document: 'Documents',
      audio: 'Audio',
      exportBackup: 'Export Backup',
      importBackup: 'Import Backup',
      clearAll: 'Clear Local Data',
      confirmClear: 'Are you sure you want to delete all locally stored conversations and creations in this browser?',
      localDisclosure:
        'All items are stored locally in this browser’s IndexedDB. There is no automatic cross-device sync—use Export Backup regularly.',
      emptyTitle: 'No saved creations yet',
      emptyBody: 'Save conversations, images, document results, video metadata, or audio from any module.',
      preview: 'Preview',
      rename: 'Rename',
      delete: 'Delete',
      download: 'Download',
      close: 'Close',
    },
    settingsModal: {
      title: 'Model & System Settings',
      subtitle: 'Choose active models per module. API keys are kept strictly on the server and never requested in the browser.',
      chatModel: 'AI Chat & Document Model',
      imageModel: 'Image Studio Model',
      videoModel: 'Video Studio Model',
      ttsModel: 'Text to Speech Model',
      transcribeModel: 'Audio Transcription Model',
      thinkingLevel: 'Thinking Level',
      systemInstruction: 'Custom System Instruction (optional)',
      systemInstructionPlaceholder: 'Example: Always explain concepts at a high-school reading level.',
      paidBadge: 'Billing Required',
      freeTierBadge: 'Default / Standard',
      apiNote:
        'Credentials are managed via server environment variables (GEMINI_API_KEY). There are no API key input fields in the UI.',
      done: 'Done',
    },
  },
};
