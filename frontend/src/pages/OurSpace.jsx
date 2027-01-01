import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Compass,
  ExternalLink,
  Gift,
  MapPin,
  Pencil,
  Pin,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '../components/Avatar';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { SkeletonBlock } from '../components/LoadingSkeleton';
import {
  BucketModal,
  NoteModal,
  WishlistModal,
} from '../components/SpaceModals';
import { useWorkspace } from '../context/WorkspaceContext';
import { NoteAPI } from '../services/NoteAPI';
import { BucketAPI, WishlistAPI } from '../services/SpaceAPI';
import { getErrorMessage } from '../services/AxiosConfig';
import { formatShortDate } from '../utils/dateUtils';
import { applySpaceChange } from '../utils/spaceCollection';

const SPACE_TABS = [
  { key: 'notes', label: 'Shared Notes', icon: StickyNote },
  { key: 'bucket', label: 'Bucket List', icon: Compass },
  { key: 'wishlist', label: 'Wishlist', icon: Gift },
];

export default function OurSpace() {
  const { socket } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = SPACE_TABS.some(tab => tab.key === requestedTab) ? requestedTab : 'notes';
  const setActiveTab = (tab) => setSearchParams({ tab }, { replace: true });

  const [notes, setNotes] = useState([]);
  const [bucketItems, setBucketItems] = useState([]);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [bucketFilter, setBucketFilter] = useState('all');

  const [noteModal, setNoteModal] = useState({ open: false, item: null });
  const [bucketModal, setBucketModal] = useState({ open: false, item: null });
  const [wishlistModal, setWishlistModal] = useState({ open: false, item: null });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const activeRead = useRef(null);
  const deletedIds = useRef(new Set());
  const applyChange = useCallback((kind, item, deleted = false) => {
    if (!item?._id) return;
    const id = kind + ':' + item._id;
    if (deleted) deletedIds.current.add(id);
    else if (deletedIds.current.has(id)) return;
    activeRead.current?.changes.push([kind, item, deleted]);
    const setter = kind === 'note' ? setNotes : kind === 'bucket' ? setBucketItems : setWishlistItems;
    setter(prev => applySpaceChange(prev, item, kind, deleted));
  }, []);
  const fetchAllSpaceData = useCallback(async () => {
    if (activeRead.current) { activeRead.current.dirty = true; return; }
    const read = { changes: [], dirty: false };
    activeRead.current = read;
    try {
      const [notesRes, bucketRes, wishlistRes] = await Promise.all([
        NoteAPI.getNotes(), BucketAPI.getItems(), WishlistAPI.getItems(),
      ]);
      if (activeRead.current !== read) return;
      const merge = (items, kind) => read.changes.filter(([k]) => k === kind).reduce((list, [,item,deleted]) => applySpaceChange(list,item,kind,deleted), items.filter(item => !deletedIds.current.has(kind + ':' + item._id)));
      setNotes(merge(notesRes.notes || [], 'note'));
      setBucketItems(merge(bucketRes.items || [], 'bucket'));
      setWishlistItems(merge(wishlistRes.items || [], 'wishlist'));
    } catch (err) {
      if (activeRead.current === read) toast.error(getErrorMessage(err, 'Could not load Our Space'));
    } finally {
      if (activeRead.current === read) {
        activeRead.current = null; setLoading(false);
        if (read.dirty) fetchAllSpaceData();
      }
    }
  }, []);

  useEffect(() => {
    fetchAllSpaceData();
    const onFocus = () => { if (!document.hidden) fetchAllSpaceData(); };
    window.addEventListener('focus', onFocus);
    const interval = setInterval(() => { if (!document.hidden) fetchAllSpaceData(); }, 60000);
    return () => { activeRead.current = null; window.removeEventListener('focus', onFocus); clearInterval(interval); };
  }, [fetchAllSpaceData]);
  useEffect(() => {
    if (!socket) return;
    const bindings = ['note','bucket','wishlist'].flatMap(kind => ['created','updated','deleted'].map(action => [kind + ':' + action, item => applyChange(kind, item, action === 'deleted')]));
    bindings.forEach(([event,handler]) => socket.on(event,handler));
    socket.on('connect',fetchAllSpaceData);
    return () => { bindings.forEach(([event,handler]) => socket.off(event,handler)); socket.off('connect',fetchAllSpaceData); };
  }, [socket, fetchAllSpaceData, applyChange]);

  const bucketStats = useMemo(() => {
    const completed = bucketItems.filter((i) => i.completed).length;
    return {
      total: bucketItems.length,
      pending: bucketItems.length - completed,
      completed,
    };
  }, [bucketItems]);

  const visibleBucketItems = useMemo(() => {
    if (bucketFilter === 'pending') return bucketItems.filter((i) => !i.completed);
    if (bucketFilter === 'completed') return bucketItems.filter((i) => i.completed);
    return bucketItems;
  }, [bucketItems, bucketFilter]);

  const handleOpenAdd = () => {
    if (activeTab === 'notes') setNoteModal({ open: true, item: null });
    if (activeTab === 'bucket') setBucketModal({ open: true, item: null });
    if (activeTab === 'wishlist') setWishlistModal({ open: true, item: null });
  };

  const handleSaveNote = async (payload) => {
    setSaving(true);
    try {
      if (noteModal.item?._id) {
        applyChange('note', (await NoteAPI.updateNote(noteModal.item._id, payload)).note);
        toast.success('Note updated');
      } else {
        applyChange('note', (await NoteAPI.createNote(payload)).note);
        toast.success('Note created');
      }
      setNoteModal({ open: false, item: null });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save note'));
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePinNote = async (note) => {
    try {
      applyChange('note', (await NoteAPI.updateNote(note._id, { pinned: !note.pinned })).note);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update note'));
    }
  };

  const handleSaveBucket = async (payload) => {
    setSaving(true);
    try {
      if (bucketModal.item?._id) {
        applyChange('bucket', (await BucketAPI.updateItem(bucketModal.item._id, payload)).item);
        toast.success('Bucket list updated');
      } else {
        applyChange('bucket', (await BucketAPI.createItem(payload)).item);
        toast.success('Added to bucket list');
      }
      setBucketModal({ open: false, item: null });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save bucket list item'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBucketComplete = async (item) => {
    try {
      applyChange('bucket', (await BucketAPI.updateItem(item._id, { completed: !item.completed })).item);
      toast.success(
        !item.completed ? 'Checked off your bucket list!' : 'Moved back to pending'
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update item'));
    }
  };

  const handleSaveWishlist = async (payload) => {
    setSaving(true);
    try {
      if (wishlistModal.item?._id) {
        applyChange('wishlist', (await WishlistAPI.updateItem(wishlistModal.item._id, payload)).item);
        toast.success('Wishlist updated');
      } else {
        applyChange('wishlist', (await WishlistAPI.createItem(payload)).item);
        toast.success('Added to wishlist');
      }
      setWishlistModal({ open: false, item: null });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save wishlist item'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleWishlistAcquired = async (item) => {
    try {
      applyChange('wishlist', (await WishlistAPI.updateItem(item._id, { acquired: !item.acquired })).item);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update wishlist item'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { kind, item } = deleteTarget;
      if (kind === 'note') await NoteAPI.deleteNote(item._id);
      if (kind === 'bucket') await BucketAPI.deleteItem(item._id);
      if (kind === 'wishlist') await WishlistAPI.deleteItem(item._id);
      applyChange(kind, item, true);
      toast.success('Removed');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete item'));
    } finally {
      setDeleting(false);
    }
  };

  const addLabel = {
    notes: 'New note',
    bucket: 'Add bucket item',
    wishlist: 'Add wishlist item',
  }[activeTab];

  return (
    <div className="space-y-6">
      {/* Header & Category Tabs */}
      <section className="card-base p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl text-ink">
              Our Space
            </h2>
            <p className="mt-1 text-sm text-muted">
              A personal corner for shared notes, bucket list adventures, and
              wishlist ideas.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="btn-primary shrink-0"
          >
            <Plus className="h-4 w-4" />
            {addLabel}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-sand/70 pt-4">
          {SPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? 'border-taupe bg-taupe-light text-ink shadow-soft'
                    : 'border-sand bg-linen/60 text-muted hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 text-taupe-dark" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonBlock className="h-44 rounded-2xl" />
          <SkeletonBlock className="h-44 rounded-2xl" />
        </div>
      ) : (
        <>
          {/* A. SHARED NOTES */}
          {activeTab === 'notes' &&
            (notes.length === 0 ? (
              <EmptyState
                icon={StickyNote}
                title="No shared notes yet"
                description="Capture dinner ideas, packing lists, love notes, or household thoughts in one place."
                action={
                  <button
                    type="button"
                    onClick={() => setNoteModal({ open: true, item: null })}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Write your first note
                  </button>
                }
              />
            ) : (
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {notes.map((note) => (
                  <article
                    key={note._id}
                    className={`card-interactive flex flex-col justify-between p-5 ${
                      note.pinned ? 'border-taupe/60 bg-surface' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          onClick={() => setNoteModal({ open: true, item: note })}
                          className="cursor-pointer font-serif text-xl text-ink hover:text-taupe-dark transition-colors"
                        >
                          {note.title}
                        </h3>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePinNote(note)}
                            title={note.pinned ? 'Unpin note' : 'Pin note'}
                            className={`rounded-lg p-1.5 transition-colors ${
                              note.pinned
                                ? 'bg-taupe-light text-taupe-dark'
                                : 'text-muted hover:bg-linen hover:text-ink'
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setNoteModal({ open: true, item: note })}
                            aria-label="Edit note"
                            className="rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'note',
                                item: note,
                                label: note.title,
                              })
                            }
                            aria-label="Delete note"
                            className="rounded-lg p-1.5 text-muted hover:bg-blush-light hover:text-blush-dark"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {note.content && (
                        <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-muted line-clamp-6">
                          {note.content}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-sand/60 pt-3 text-xs text-muted">
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={note.createdBy?.name}
                          src={note.createdBy?.avatar}
                          size="xs"
                        />
                        <span>{note.createdBy?.name?.split(' ')[0]}</span>
                      </div>
                      <span>Updated {formatShortDate(note.updatedAt)}</span>
                    </div>
                  </article>
                ))}
              </section>
            ))}

          {/* B. BUCKET LIST */}
          {activeTab === 'bucket' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-sand bg-surface p-1">
                  {[
                    { key: 'all', label: `All (${bucketStats.total})` },
                    { key: 'pending', label: `Pending (${bucketStats.pending})` },
                    {
                      key: 'completed',
                      label: `Completed (${bucketStats.completed})`,
                    },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setBucketFilter(f.key)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        bucketFilter === f.key
                          ? 'bg-taupe-light text-ink'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {visibleBucketItems.length === 0 ? (
                <EmptyState
                  icon={Compass}
                  title="Your bucket list is open"
                  description="Add destinations, adventures, and milestones you want to experience together."
                  action={
                    <button
                      type="button"
                      onClick={() => setBucketModal({ open: true, item: null })}
                      className="btn-primary"
                    >
                      <Plus className="h-4 w-4" />
                      Add bucket list item
                    </button>
                  }
                />
              ) : (
                <section className="space-y-3">
                  {visibleBucketItems.map((item) => (
                    <article
                      key={item._id}
                      className={`card-interactive p-4 sm:p-5 ${
                        item.completed ? 'bg-linen/60' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleBucketComplete(item)}
                            aria-label="Toggle bucket list completion"
                            className="mt-0.5 shrink-0 text-taupe-dark hover:text-ink"
                          >
                            {item.completed ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <Circle className="h-5 w-5 text-muted" />
                            )}
                          </button>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="badge-soft border border-sand bg-linen text-ink">
                                {item.category}
                              </span>
                              {item.location && (
                                <span className="inline-flex items-center gap-1 text-xs text-muted">
                                  <MapPin className="h-3.5 w-3.5 text-taupe-dark" />
                                  {item.location}
                                </span>
                              )}
                              {item.completed && item.completedAt && (
                                <span className="badge-soft border border-blush/50 bg-blush-light text-ink">
                                  Done {formatShortDate(item.completedAt)}
                                </span>
                              )}
                            </div>

                            <h3
                              className={`mt-2 font-serif text-xl ${
                                item.completed
                                  ? 'line-through text-muted'
                                  : 'text-ink'
                              }`}
                            >
                              {item.title}
                            </h3>
                            {item.description && (
                              <p className="mt-1 text-sm text-muted">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setBucketModal({ open: true, item })}
                            aria-label="Edit bucket item"
                            className="rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'bucket',
                                item,
                                label: item.title,
                              })
                            }
                            aria-label="Delete bucket item"
                            className="rounded-lg p-1.5 text-muted hover:bg-blush-light hover:text-blush-dark"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </section>
              )}
            </div>
          )}

          {/* C. WISHLIST */}
          {activeTab === 'wishlist' &&
            (wishlistItems.length === 0 ? (
              <EmptyState
                icon={Gift}
                title="Wishlist is empty"
                description="Save items for your home, gift ideas, or experiences you both want to try."
                action={
                  <button
                    type="button"
                    onClick={() => setWishlistModal({ open: true, item: null })}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Add wishlist item
                  </button>
                }
              />
            ) : (
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {wishlistItems.map((item) => (
                  <article
                    key={item._id}
                    className={`card-interactive p-5 ${
                      item.acquired ? 'bg-linen/60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleWishlistAcquired(item)}
                          aria-label="Toggle acquired"
                          className="mt-0.5 shrink-0 text-taupe-dark hover:text-ink"
                        >
                          {item.acquired ? (
                            <CheckCircle2 className="h-5 w-5" />
                          ) : (
                            <Circle className="h-5 w-5 text-muted" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="badge-soft border border-sand bg-linen text-ink">
                              {item.kind}
                            </span>
                            {item.estimatedPrice && (
                              <span className="badge-soft border border-sand bg-surface text-muted">
                                {item.estimatedPrice}
                              </span>
                            )}
                          </div>
                          <h3
                            className={`mt-2 font-serif text-xl ${
                              item.acquired
                                ? 'line-through text-muted'
                                : 'text-ink'
                            }`}
                          >
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="mt-1 text-sm text-muted">
                              {item.description}
                            </p>
                          )}
                          {item.link && (
                            <a
                              href={item.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-taupe-dark hover:underline"
                            >
                              Open link
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setWishlistModal({ open: true, item })}
                          aria-label="Edit wishlist item"
                          className="rounded-lg p-1.5 text-muted hover:bg-linen hover:text-ink"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'wishlist',
                              item,
                              label: item.title,
                            })
                          }
                          aria-label="Delete wishlist item"
                          className="rounded-lg p-1.5 text-muted hover:bg-blush-light hover:text-blush-dark"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            ))}
        </>
      )}

      <NoteModal
        isOpen={noteModal.open}
        note={noteModal.item}
        saving={saving}
        onClose={() => setNoteModal({ open: false, item: null })}
        onSave={handleSaveNote}
      />

      <BucketModal
        isOpen={bucketModal.open}
        item={bucketModal.item}
        saving={saving}
        onClose={() => setBucketModal({ open: false, item: null })}
        onSave={handleSaveBucket}
      />

      <WishlistModal
        isOpen={wishlistModal.open}
        item={wishlistModal.item}
        saving={saving}
        onClose={() => setWishlistModal({ open: false, item: null })}
        onSave={handleSaveWishlist}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Confirm removal"
        message={`Are you sure you want to delete "${deleteTarget?.label}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
