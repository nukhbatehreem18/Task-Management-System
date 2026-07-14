import { useEffect, useState } from "react";
import {
  LayoutGrid, Users, LogOut, Plus, X, Trash2, Pencil, MessageSquare,
  ChevronLeft, ChevronRight, Shield, Search, Calendar, UserPlus, Loader2
} from "lucide-react";
import { api, saveToken, clearToken, getToken } from "./api.js";

const INK = "#1E2A32";
const INK_SOFT = "#4B5A63";
const PAGE_BG = "#ECEEF0";
const CARD_BG = "#FFFFFF";
const BORDER = "#D8DBDD";
const TEAL = "#1D6E63";

const PRIORITY_META = {
  low:    { label: "Low",    color: "#4C6579", bg: "#EAEFF2" },
  medium: { label: "Medium", color: "#9C5E13", bg: "#FBEEDD" },
  high:   { label: "High",   color: "#9C3A2A", bg: "#FBE7E2" },
  urgent: { label: "Urgent", color: "#7A1F14", bg: "#F7D9D3" },
};
const STATUS_META = {
  backlog:     { label: "Backlog" },
  in_progress: { label: "In progress" },
  review:      { label: "In review" },
  done:        { label: "Done" },
};
const STATUS_ORDER = ["backlog", "in_progress", "review", "done"];
const ROLE_META = {
  admin:   { label: "Admin",   color: "#7A1F14", bg: "#F7D9D3" },
  manager: { label: "Manager", color: "#0F4C43", bg: "#DCEFEA" },
  member:  { label: "Member",  color: "#4B5A63", bg: "#E7E9EA" },
};

function fmtDate(d) {
  if (!d) return "No due date";
  return new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function fmtTs(ts) {
  const dt = new Date(ts);
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " · " +
    dt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function Avatar({ user, size = 28 }) {
  if (!user) {
    return (
      <div style={{ width: size, height: size, borderRadius: "50%", background: "#E7E9EA", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, color: INK_SOFT, flexShrink: 0, border: `1px dashed ${BORDER}` }}>—</div>
    );
  }
  return (
    <div title={user.name} style={{ width: size, height: size, borderRadius: "50%", background: user.color, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 600, fontSize: size * 0.38, flexShrink: 0 }}>{user.initials}</div>
  );
}
function Badge({ text, color, bg }) {
  return <span style={{ background: bg, color, fontSize: 11.5, fontWeight: 700, letterSpacing: 0.3, padding: "3px 8px", borderRadius: 20, textTransform: "uppercase", whiteSpace: "nowrap" }}>{text}</span>;
}
function IconBtn({ onClick, title, children, danger }) {
  return (
    <button onClick={onClick} title={title} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 28, height: 28, borderRadius: 6, border: "none", background: "transparent", color: danger ? "#B4402F" : INK_SOFT, cursor: "pointer" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = danger ? "#FBE7E2" : "#E7E9EA")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>{children}</button>
  );
}
function Button({ onClick, children, variant = "secondary", style, type = "button", disabled }) {
  const base = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 13.5, padding: "8px 14px", borderRadius: 8, cursor: disabled ? "default" : "pointer", border: "1px solid transparent", opacity: disabled ? 0.6 : 1 };
  const variants = {
    primary: { background: TEAL, color: "#fff" },
    secondary: { background: "#fff", color: INK, border: `1px solid ${BORDER}` },
    ghost: { background: "transparent", color: INK_SOFT },
    danger: { background: "#B4402F", color: "#fff" },
  };
  return <button type={type} disabled={disabled} onClick={onClick} style={{ ...base, ...variants[variant], ...style }}>{children}</button>;
}
function Field({ label, children }) {
  return (
    <label style={{ display: "block", marginBottom: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: INK_SOFT, marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.4 }}>{label}</div>
      {children}
    </label>
  );
}
const inputStyle = { width: "100%", padding: "9px 11px", borderRadius: 7, border: `1px solid ${BORDER}`, fontSize: 14, fontFamily: "inherit", color: INK, background: "#fff", boxSizing: "border-box" };

const fontImport = (
  <style>{`@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@500&display=swap');`}</style>
);

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [view, setView] = useState("board");
  const [modalTask, setModalTask] = useState(null);
  const [filterAssignee, setFilterAssignee] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [search, setSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [dataError, setDataError] = useState("");

  // restore session on load
  useEffect(() => {
    (async () => {
      if (!getToken()) { setAuthLoading(false); return; }
      try {
        const { user } = await api.me();
        setCurrentUser(user);
      } catch {
        clearToken();
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  // load data once logged in
  useEffect(() => {
    if (!currentUser) return;
    (async () => {
      try {
        const [{ users }, { tasks }] = await Promise.all([api.getUsers(), api.getTasks()]);
        setUsers(users);
        setTasks(tasks);
        setDataError("");
      } catch (e) {
        setDataError("Couldn't reach the backend. Is `npm run dev` running inside the backend/ folder?");
      }
    })();
  }, [currentUser]);

  const userById = (id) => users.find((u) => u.id === id) || null;
  const can = {
    editTask: (task) => currentUser && (currentUser.role !== "member" || task.assigneeId === currentUser.id || task.reporterId === currentUser.id),
    deleteTask: () => currentUser && (currentUser.role === "admin" || currentUser.role === "manager"),
    assign: () => currentUser && currentUser.role !== "member",
    manageTeam: () => currentUser && currentUser.role === "admin",
  };

  function handleAuthed(user) { setCurrentUser(user); }
  function signOut() { clearToken(); setCurrentUser(null); setUsers([]); setTasks([]); setView("board"); }

  async function saveTask(patchOrTask, isNew) {
    try {
      if (isNew) {
        const { task } = await api.createTask(patchOrTask);
        setTasks((prev) => [task, ...prev]);
      } else {
        const { task } = await api.updateTask(patchOrTask.id, patchOrTask);
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      }
      setModalTask(null);
    } catch (e) { alert(e.message); }
  }
  async function deleteTask(id) {
    try {
      await api.deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      setConfirmDelete(null);
    } catch (e) { alert(e.message); }
  }
  async function moveStatus(task, dir) {
    const idx = STATUS_ORDER.indexOf(task.status);
    const next = idx + dir;
    if (next < 0 || next >= STATUS_ORDER.length) return;
    try {
      const { task: updated } = await api.updateTask(task.id, { status: STATUS_ORDER[next] });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (e) { alert(e.message); }
  }
  async function addComment(taskId, text) {
    if (!text.trim()) return;
    try {
      const { comment } = await api.addComment(taskId, text);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, comments: [...t.comments, comment] } : t)));
    } catch (e) { alert(e.message); }
  }
  async function changeRole(userId, role) {
    try {
      const { user } = await api.changeRole(userId, role);
      setUsers((prev) => prev.map((u) => (u.id === userId ? user : u)));
    } catch (e) { alert(e.message); }
  }
  async function removeMember(userId) {
    try {
      await api.removeUser(userId);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setTasks((prev) => prev.map((t) => (t.assigneeId === userId ? { ...t, assigneeId: null } : t)));
    } catch (e) { alert(e.message); }
  }

  const filteredTasks = tasks.filter((t) => {
    if (filterAssignee !== "all" && t.assigneeId !== filterAssignee) return false;
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    if (search.trim() && !t.title.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  if (authLoading) {
    return (
      <div style={{ minHeight: 640, background: PAGE_BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {fontImport}<Loader2 className="spin" size={22} color={INK_SOFT} />
        <style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen onAuthed={handleAuthed} />;
  }

  return (
    <div style={{ minHeight: 640, background: PAGE_BG, fontFamily: "'Inter', sans-serif", color: INK }}>
      {fontImport}

      <div style={{ background: CARD_BG, borderBottom: `1px solid ${BORDER}`, padding: "12px 20px", display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: TEAL, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <LayoutGrid size={15} color="#fff" />
          </div>
          <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17 }}>Taskflow</span>
        </div>

        <div style={{ display: "flex", gap: 4, background: "#F1F2F3", borderRadius: 9, padding: 3 }}>
          {[["board", "Board", LayoutGrid], ["team", "Team", Users]].map(([key, label, Icon]) => (
            <button key={key} onClick={() => setView(key)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 7, border: "none", cursor: "pointer", fontSize: 13.5, fontWeight: 600, fontFamily: "'Space Grotesk', sans-serif", background: view === key ? "#fff" : "transparent", color: view === key ? INK : INK_SOFT, boxShadow: view === key ? "0 1px 2px rgba(0,0,0,0.08)" : "none" }}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1 }} />
        {view === "board" && <Button variant="primary" onClick={() => setModalTask("new")}><Plus size={15} /> New task</Button>}

        <div style={{ display: "flex", alignItems: "center", gap: 9, paddingLeft: 12, borderLeft: `1px solid ${BORDER}` }}>
          <Avatar user={currentUser} size={30} />
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.2 }}>{currentUser.name}</div>
            <div style={{ fontSize: 11, color: INK_SOFT, lineHeight: 1.2 }}>{ROLE_META[currentUser.role].label}</div>
          </div>
          <IconBtn onClick={signOut} title="Sign out"><LogOut size={16} /></IconBtn>
        </div>
      </div>

      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "22px 20px 60px" }}>
        {dataError && (
          <div style={{ background: "#FBE7E2", color: "#7A1F14", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontSize: 13.5 }}>{dataError}</div>
        )}
        {view === "board" ? (
          <>
            <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ position: "relative", flex: "1 1 220px", maxWidth: 280 }}>
                <Search size={15} color={INK_SOFT} style={{ position: "absolute", left: 10, top: 10 }} />
                <input placeholder="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...inputStyle, paddingLeft: 32 }} />
              </div>
              <select value={filterAssignee} onChange={(e) => setFilterAssignee(e.target.value)} style={{ ...inputStyle, width: 170 }}>
                <option value="all">All assignees</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
              <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} style={{ ...inputStyle, width: 150 }}>
                <option value="all">All priorities</option>
                {Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 14 }}>
              {STATUS_ORDER.map((statusKey) => {
                const colTasks = filteredTasks.filter((t) => t.status === statusKey);
                return (
                  <div key={statusKey} style={{ background: "#E4E7E8", borderRadius: 12, padding: 10, minHeight: 200 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 6px 10px" }}>
                      <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: 0.3, color: INK_SOFT }}>{STATUS_META[statusKey].label}</span>
                      <span style={{ fontSize: 12, color: INK_SOFT, background: "#fff", borderRadius: 20, padding: "1px 8px", fontWeight: 600 }}>{colTasks.length}</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {colTasks.map((task) => {
                        const assignee = userById(task.assigneeId);
                        const pm = PRIORITY_META[task.priority];
                        const editable = can.editTask(task);
                        return (
                          <div key={task.id} style={{ background: CARD_BG, borderRadius: 10, border: `1px solid ${BORDER}`, borderLeft: `3px solid ${pm.color}`, padding: "10px 11px 9px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
                              <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 10.5, color: "#9AA1A6" }}>{task.id}</span>
                              <Badge text={pm.label} color={pm.color} bg={pm.bg} />
                            </div>
                            <div style={{ fontWeight: 600, fontSize: 13.5, margin: "6px 0 8px", lineHeight: 1.35, cursor: "pointer" }} onClick={() => setModalTask(task)}>{task.title}</div>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, color: INK_SOFT, fontSize: 11.5 }}><Calendar size={12} /> {fmtDate(task.due)}</div>
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                {task.comments.length > 0 && <span style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 11.5, color: INK_SOFT }}><MessageSquare size={12} /> {task.comments.length}</span>}
                                <Avatar user={assignee} size={22} />
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 9, paddingTop: 8, borderTop: `1px solid #EEF0F1` }}>
                              <div style={{ display: "flex", gap: 2 }}>
                                <IconBtn title="Move left" onClick={() => moveStatus(task, -1)}><ChevronLeft size={15} /></IconBtn>
                                <IconBtn title="Move right" onClick={() => moveStatus(task, 1)}><ChevronRight size={15} /></IconBtn>
                              </div>
                              <div style={{ display: "flex", gap: 2 }}>
                                {editable && <IconBtn title="Edit" onClick={() => setModalTask(task)}><Pencil size={14} /></IconBtn>}
                                {can.deleteTask() && <IconBtn title="Delete" danger onClick={() => setConfirmDelete(task)}><Trash2 size={14} /></IconBtn>}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {colTasks.length === 0 && <div style={{ fontSize: 12, color: "#9AA1A6", textAlign: "center", padding: "18px 4px" }}>No tasks</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <TeamView users={users} currentUser={currentUser} canManage={can.manageTeam()} onChangeRole={changeRole} onRemove={removeMember} tasks={tasks} />
        )}
      </div>

      {modalTask && (
        <TaskModal
          key={modalTask === "new" ? "new" : modalTask.id}
          task={modalTask === "new" ? null : modalTask}
          users={users} currentUser={currentUser} canAssign={can.assign()}
          onClose={() => setModalTask(null)}
          onSave={(t, isNew) => saveTask(t, isNew)}
          onAddComment={addComment}
        />
      )}

      {confirmDelete && (
        <Overlay onClose={() => setConfirmDelete(null)}>
          <div style={{ padding: 22, maxWidth: 360 }}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8, fontFamily: "'Space Grotesk', sans-serif" }}>Delete task?</div>
            <p style={{ fontSize: 13.5, color: INK_SOFT, marginBottom: 18 }}>"{confirmDelete.title}" ({confirmDelete.id}) will be permanently removed.</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => deleteTask(confirmDelete.id)}>Delete</Button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}

function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = mode === "login" ? await api.login(email, password) : await api.register(name, email, password);
      saveToken(result.token);
      onAuthed(result.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: 640, background: PAGE_BG, fontFamily: "'Inter', sans-serif", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      {fontImport}
      <div style={{ maxWidth: 400, width: "100%" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", marginBottom: 6 }}>
          <div style={{ width: 34, height: 34, borderRadius: 8, background: TEAL, display: "flex", alignItems: "center", justifyContent: "center" }}><LayoutGrid size={18} color="#fff" /></div>
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 24, fontWeight: 700, color: INK, margin: 0 }}>Taskflow</h1>
        </div>
        <p style={{ textAlign: "center", color: INK_SOFT, fontSize: 13.5, marginTop: 0, marginBottom: 24 }}>Sign in with a real account, backed by the local API</p>

        <div style={{ background: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 12, padding: 22 }}>
          <div style={{ display: "flex", gap: 4, background: "#F1F2F3", borderRadius: 9, padding: 3, marginBottom: 18 }}>
            {["login", "signup"].map((m) => (
              <button key={m} type="button" onClick={() => { setMode(m); setError(""); }} style={{ flex: 1, padding: "7px 0", borderRadius: 7, border: "none", cursor: "pointer", fontSize: 13.5, fontWeight: 600, fontFamily: "'Space Grotesk', sans-serif", background: mode === m ? "#fff" : "transparent", color: mode === m ? INK : INK_SOFT, boxShadow: mode === m ? "0 1px 2px rgba(0,0,0,0.08)" : "none", textTransform: "capitalize" }}>{m}</button>
            ))}
          </div>

          <form onSubmit={submit}>
            {mode === "signup" && (
              <Field label="Full name">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ayesha Khan" style={inputStyle} required />
              </Field>
            )}
            <Field label="Email">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={inputStyle} required />
            </Field>
            <Field label="Password">
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" style={inputStyle} required minLength={6} />
            </Field>

            {error && <div style={{ background: "#FBE7E2", color: "#7A1F14", padding: "8px 11px", borderRadius: 7, fontSize: 13, marginBottom: 14 }}>{error}</div>}

            <Button type="submit" variant="primary" disabled={loading} style={{ width: "100%", justifyContent: "center", padding: "10px 0" }}>
              {loading ? <Loader2 size={15} className="spin" /> : mode === "login" ? "Sign in" : "Create account"}
            </Button>
            <style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </form>
        </div>
        <p style={{ textAlign: "center", color: "#8A9299", fontSize: 12, marginTop: 16 }}>
          First person to sign up becomes Admin. Everyone after that starts as a Member.
        </p>
      </div>
    </div>
  );
}

function Overlay({ onClose, children }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(20,26,30,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }} onClick={onClose}>
      <div style={{ background: CARD_BG, borderRadius: 14, maxWidth: 560, width: "100%", maxHeight: "88vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

function TeamView({ users, currentUser, canManage, onChangeRole, onRemove, tasks }) {
  return (
    <div style={{ maxWidth: 720 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <Shield size={17} color={INK_SOFT} />
        <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 18, margin: 0 }}>Team</h2>
      </div>
      <p style={{ color: INK_SOFT, fontSize: 13.5, marginTop: 4, marginBottom: 18 }}>
        {canManage ? "As admin, you can change roles and remove teammates. New teammates join by signing up." : "Only admins can manage roles and membership."}
      </p>
      <div style={{ background: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 12, overflow: "hidden" }}>
        {users.map((u, i) => {
          const openTasks = tasks.filter((t) => t.assigneeId === u.id && t.status !== "done").length;
          return (
            <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", borderTop: i === 0 ? "none" : `1px solid #F0F1F2` }}>
              <Avatar user={u} size={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{u.name} {u.id === currentUser.id && <span style={{ color: INK_SOFT, fontWeight: 400 }}>(you)</span>}</div>
                <div style={{ fontSize: 12, color: INK_SOFT }}>{u.email} · {openTasks} open task{openTasks !== 1 ? "s" : ""}</div>
              </div>
              {canManage ? (
                <select value={u.role} onChange={(e) => onChangeRole(u.id, e.target.value)} style={{ ...inputStyle, width: 130, padding: "6px 8px", fontSize: 12.5 }}>
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="member">Member</option>
                </select>
              ) : (
                <Badge text={ROLE_META[u.role].label} color={ROLE_META[u.role].color} bg={ROLE_META[u.role].bg} />
              )}
              {canManage && u.id !== currentUser.id && <IconBtn title="Remove from team" danger onClick={() => onRemove(u.id)}><Trash2 size={15} /></IconBtn>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TaskModal({ task, users, currentUser, canAssign, onClose, onSave, onAddComment }) {
  const isNew = !task;
  const [title, setTitle] = useState(task?.title || "");
  const [desc, setDesc] = useState(task?.desc || "");
  const [status, setStatus] = useState(task?.status || "backlog");
  const [priority, setPriority] = useState(task?.priority || "medium");
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId || "");
  const [due, setDue] = useState(task?.due || "");
  const [commentText, setCommentText] = useState("");

  function handleSave() {
    if (!title.trim()) return;
    const payload = { title: title.trim(), desc: desc.trim(), status, priority, assigneeId: assigneeId || null, due: due || null };
    onSave(isNew ? payload : { ...payload, id: task.id }, isNew);
  }

  return (
    <Overlay onClose={onClose}>
      <div style={{ padding: "20px 22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: "#9AA1A6" }}>{isNew ? "New task" : task.id}</div>
          <IconBtn onClick={onClose} title="Close"><X size={18} /></IconBtn>
        </div>
        <Field label="Title"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to get done?" style={inputStyle} /></Field>
        <Field label="Description"><textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Add more detail" style={{ ...inputStyle, resize: "vertical" }} /></Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Status"><select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>{STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}</select></Field>
          <Field label="Priority"><select value={priority} onChange={(e) => setPriority(e.target.value)} style={inputStyle}>{Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
          <Field label="Assignee"><select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={!canAssign} style={inputStyle}><option value="">Unassigned</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></Field>
          <Field label="Due date"><input type="date" value={due || ""} onChange={(e) => setDue(e.target.value)} style={inputStyle} /></Field>
        </div>

        {!isNew && (
          <div style={{ marginTop: 6, paddingTop: 16, borderTop: `1px solid #EEF0F1` }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: INK_SOFT, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 10 }}>Comments</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12, maxHeight: 180, overflowY: "auto" }}>
              {task.comments.length === 0 && <div style={{ fontSize: 13, color: "#9AA1A6" }}>No comments yet.</div>}
              {task.comments.map((c) => {
                const cu = users.find((u) => u.id === c.userId);
                return (
                  <div key={c.id} style={{ display: "flex", gap: 9 }}>
                    <Avatar user={cu} size={26} />
                    <div>
                      <div style={{ fontSize: 12.5 }}><span style={{ fontWeight: 600 }}>{cu?.name || "Former teammate"}</span> <span style={{ color: "#9AA1A6" }}>{fmtTs(c.ts)}</span></div>
                      <div style={{ fontSize: 13.5, marginTop: 2 }}>{c.text}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input placeholder="Write a comment" value={commentText} onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && commentText.trim()) { onAddComment(task.id, commentText); setCommentText(""); } }}
                style={{ ...inputStyle, flex: 1 }} />
              <Button variant="secondary" onClick={() => { if (commentText.trim()) { onAddComment(task.id, commentText); setCommentText(""); } }}>Send</Button>
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>{isNew ? "Create task" : "Save changes"}</Button>
        </div>
      </div>
    </Overlay>
  );
}
