import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';

const MAX_SKILLS = 30;
const MAX_SKILL_LENGTH = 40;
const MAX_FILE_BYTES = 2 * 1024 * 1024;

const Profile = () => {
  const [hasResume, setHasResume] = useState(false);
  const [skills, setSkills] = useState([]);
  const [resumeUpdatedAt, setResumeUpdatedAt] = useState(null);
  const [newSkill, setNewSkill] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [savingSkills, setSavingSkills] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/profile/resume-status`);
      setHasResume(Boolean(response.data.hasResume));
      setSkills(Array.isArray(response.data.skills) ? response.data.skills : []);
      setResumeUpdatedAt(response.data.resumeUpdatedAt || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load resume status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const uploadFile = async (file) => {
    if (!file) return;
    setError('');
    setSuccess('');

    if (file.type !== 'application/pdf') {
      setError('Please select a PDF file.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError('PDF must be 2 MB or smaller.');
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    try {
      setUploading(true);
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/profile/resume`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setHasResume(true);
      setSkills(Array.isArray(response.data.skills) ? response.data.skills : []);
      setResumeUpdatedAt(response.data.resumeUpdatedAt || new Date().toISOString());
      setSuccess('Resume parsed and skills updated!');
    } catch (err) {
      const status = err.response?.status;
      if (status === 503) {
        setError('Resume parsing is not configured yet. Please contact the administrator.');
      } else if (status === 429) {
        setError('Upload limit reached (5 resumes per hour). Please try again later.');
      } else {
        setError(err.response?.data?.message || 'Failed to process resume.');
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    uploadFile(file);
  };

  const handleAddSkill = () => {
    const cleaned = newSkill.trim().toLowerCase();
    if (!cleaned) return;
    if (cleaned.length > MAX_SKILL_LENGTH) {
      setError(`Each skill must be ${MAX_SKILL_LENGTH} characters or fewer.`);
      return;
    }
    if (skills.length >= MAX_SKILLS) {
      setError(`Maximum of ${MAX_SKILLS} skills allowed.`);
      return;
    }
    if (!skills.includes(cleaned)) {
      setSkills([...skills, cleaned]);
    }
    setNewSkill('');
    setError('');
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleSaveSkills = async () => {
    try {
      setSavingSkills(true);
      setError('');
      setSuccess('');
      const response = await axios.put(`${import.meta.env.VITE_API_URL}/profile/skills`, { skills });
      setSkills(Array.isArray(response.data.skills) ? response.data.skills : []);
      setSuccess('Skills saved successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save skills.');
    } finally {
      setSavingSkills(false);
    }
  };

  const handleDeleteResume = async () => {
    const confirmed = window.confirm(
      'Delete your uploaded resume text, embedding, and extracted skills? This cannot be undone.'
    );
    if (!confirmed) return;

    try {
      setDeleting(true);
      setError('');
      setSuccess('');
      await axios.delete(`${import.meta.env.VITE_API_URL}/profile/resume`);
      setHasResume(false);
      setSkills([]);
      setResumeUpdatedAt(null);
      setSuccess('Your resume data has been deleted.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete resume.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 animate-fade-in">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-wider text-orange-500">
          Student Profile
        </span>
        <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
          Resume & Skill Matcher
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Upload a text-based PDF resume to see match scores and skill gaps on every placement drive.
        </p>
      </div>

      {/* Privacy note */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-6 text-xs text-slate-600 leading-relaxed">
        <span className="font-bold text-slate-800">Privacy note:</span> Your resume text is used only to compute skill matches. Placement admins see your skills and match score, not the resume itself.
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm font-semibold mb-6">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-4 rounded-xl text-sm font-semibold mb-6">
          {success}
        </div>
      )}

      {/* Upload Dropzone */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Upload Resume (PDF, max 2 MB)
          </h2>
          {resumeUpdatedAt && (
            <span className="text-xs text-slate-500 font-medium">
              Last updated: {new Date(resumeUpdatedAt).toLocaleDateString()}
            </span>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
            dragActive
              ? 'border-orange-500 bg-orange-50'
              : 'border-slate-300 bg-slate-50/50 hover:border-orange-300'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => uploadFile(e.target.files?.[0])}
          />

          {uploading ? (
            <div className="flex flex-col items-center gap-3">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-orange-500"></div>
              <p className="text-sm font-semibold text-slate-600">Parsing resume and extracting skills...</p>
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-700 mb-2">
                Drag and drop your PDF resume here, or choose a file
              </p>
              <p className="text-xs text-slate-500 mb-4">
                Text-based PDFs only. Scanned image PDFs cannot be parsed.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-sm transition-colors shadow-sm"
              >
                {hasResume ? 'Replace Resume PDF' : 'Choose PDF File'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Extracted Skills Editor */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Extracted Skills ({skills.length}/{MAX_SKILLS})
          </h2>
          {hasResume && (
            <button
              type="button"
              onClick={handleDeleteResume}
              disabled={deleting}
              className="px-4 py-1.5 border border-red-200 hover:bg-red-50 text-red-600 rounded-lg text-xs font-semibold transition-colors"
            >
              {deleting ? 'Deleting...' : 'Delete my resume'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mb-4 min-h-[36px]">
          {skills.length === 0 ? (
            <span className="text-xs text-slate-400">
              No skills yet. Upload a resume or add skills manually below.
            </span>
          ) : (
            skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-orange-50 border border-orange-200 text-orange-700 rounded-full text-xs font-semibold"
              >
                <span>{skill}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(skill)}
                  className="text-orange-500 hover:text-red-600 font-bold leading-none"
                  aria-label={`Remove ${skill}`}
                >
                  &times;
                </button>
              </span>
            ))
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                handleAddSkill();
              }
            }}
            placeholder="Add a skill (press Enter)"
            className="flex-1 bg-white border border-slate-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none"
          />
          <button
            type="button"
            onClick={handleAddSkill}
            className="px-4 py-2.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold transition-colors"
          >
            Add
          </button>
          <button
            type="button"
            onClick={handleSaveSkills}
            disabled={savingSkills}
            className="px-6 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            {savingSkills ? 'Saving...' : 'Save Skills'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Profile;
