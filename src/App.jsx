import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function App() {
  const [polls, setPolls] = useState([]);
  const [currentPollId, setCurrentPollId] = useState(null);
  const [currentPoll, setCurrentPoll] = useState(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newOptions, setNewOptions] = useState(['', '']);
  const [loading, setLoading] = useState(true);

  const colors = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  // 全アンケートを取得
  const loadPolls = async () => {
    try {
      const { data, error } = await supabase
        .from('polls')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setPolls(data || []);
      
      // アクティブなアンケートを取得（最初のものをデフォルト）
      if (data && data.length > 0) {
        const activePoll = data.find(p => p.is_active) || data[0];
        setCurrentPollId(activePoll.id);
        setCurrentPoll(activePoll);
      }
    } catch (err) {
      console.error('読み込みエラー:', err);
    } finally {
      setLoading(false);
    }
  };

  // リアルタイム更新
  useEffect(() => {
    loadPolls();

    const channel = supabase
      .channel('all-polls-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'polls'
        },
        () => {
          loadPolls();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // 現在のアンケートを更新
  useEffect(() => {
    if (currentPollId && polls.length > 0) {
      const poll = polls.find(p => p.id === currentPollId);
      setCurrentPoll(poll);
    }
  }, [currentPollId, polls]);

  // 投票処理
  const handleVote = async (option) => {
    if (!currentPoll) return;

    try {
      const newVotes = { ...currentPoll.votes };
      newVotes[option] = (newVotes[option] || 0) + 1;

      const { error } = await supabase
        .from('polls')
        .update({ 
          votes: newVotes,
          updated_at: new Date().toISOString()
        })
        .eq('id', currentPollId);

      if (error) throw error;
    } catch (err) {
      console.error('投票エラー:', err);
      alert('投票に失敗しました');
    }
  };

  // 新しいアンケートを作成
  const createNewPoll = async () => {
    if (!newQuestion.trim()) {
      alert('質問を入力してください');
      return;
    }

    const validOptions = newOptions.filter(opt => opt.trim());
    if (validOptions.length < 2) {
      alert('選択肢を2つ以上入力してください');
      return;
    }

    try {
      const pollId = `poll_${Date.now()}`;
      const initialVotes = {};
      validOptions.forEach(opt => {
        initialVotes[opt.trim()] = 0;
      });

      const { error } = await supabase
        .from('polls')
        .insert([{
          id: pollId,
          question: newQuestion.trim(),
          options: validOptions.map(o => o.trim()),
          votes: initialVotes,
          is_active: false
        }]);

      if (error) throw error;

      setNewQuestion('');
      setNewOptions(['', '']);
      alert('新しいアンケートを作成しました！');
      loadPolls();
    } catch (err) {
      console.error('作成エラー:', err);
      alert('作成に失敗しました');
    }
    console.log('Creating poll...', { newQuestion, validOptions: newOptions.filter(opt => opt.trim()) });
  
  if (!newQuestion.trim()) {
    alert('質問を入力してください');
    return;
  }

  const validOptions = newOptions.filter(opt => opt.trim());
  if (validOptions.length < 2) {
    alert('選択肢を2つ以上入力してください');
    return;
  }

  try {
    const pollId = `poll_${Date.now()}`;
    const initialVotes = {};
    validOptions.forEach(opt => {
      initialVotes[opt.trim()] = 0;
    });

    console.log('Inserting data:', { pollId, question: newQuestion.trim(), options: validOptions.map(o => o.trim()), votes: initialVotes });

    const { data, error } = await supabase
      .from('polls')
      .insert([{
        id: pollId,
        question: newQuestion.trim(),
        options: validOptions.map(o => o.trim()),
        votes: initialVotes,
        is_active: false
      }]);

    console.log('Insert result:', { data, error });

    if (error) {
      console.error('Insert error:', error);
      throw error;
    }

    setNewQuestion('');
    setNewOptions(['', '']);
    alert('新しいアンケートを作成しました！');
    loadPolls();
  } catch (err) {
    console.error('作成エラー:', err);
    alert('作成に失敗しました: ' + err.message);
  }



  };

  // アンケートをアクティブ化
  const setActivePoll = async (pollId) => {
    try {
      // 全てのアンケートを非アクティブに
      await supabase
        .from('polls')
        .update({ is_active: false })
        .neq('id', '');

      // 選択したアンケートをアクティブに
      const { error } = await supabase
        .from('polls')
        .update({ is_active: true })
        .eq('id', pollId);

      if (error) throw error;

      setCurrentPollId(pollId);
      alert('アンケートをアクティブにしました！');
    } catch (err) {
      console.error('更新エラー:', err);
      alert('更新に失敗しました');
    }
  };

  // アンケートを削除
  const deletePoll = async (pollId) => {
    if (!confirm('このアンケートを削除しますか？')) return;

    try {
      const { error } = await supabase
        .from('polls')
        .delete()
        .eq('id', pollId);

      if (error) throw error;

      if (currentPollId === pollId) {
        setCurrentPollId(null);
        setCurrentPoll(null);
      }

      alert('削除しました！');
      loadPolls();
    } catch (err) {
      console.error('削除エラー:', err);
      alert('削除に失敗しました');
    }
  };

  // 投票をリセット
  const resetVotes = async (pollId) => {
    if (!confirm('この投票をリセットしますか？')) return;

    try {
      const poll = polls.find(p => p.id === pollId);
      const resetVotes = {};
      poll.options.forEach(opt => {
        resetVotes[opt] = 0;
      });

      const { error } = await supabase
        .from('polls')
        .update({ votes: resetVotes })
        .eq('id', pollId);

      if (error) throw error;
      alert('リセットしました！');
    } catch (err) {
      console.error('リセットエラー:', err);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'linear-gradient(to bottom right, #dbeafe, #e0e7ff)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '50px', height: '50px', border: '4px solid #e5e7eb', borderTop: '4px solid #10b981', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }}></div>
          <p style={{ color: '#6b7280', fontSize: '14px' }}>読み込み中...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const totalVotes = currentPoll ? Object.values(currentPoll.votes).reduce((sum, count) => sum + count, 0) : 0;
  const chartData = currentPoll ? currentPoll.options.map(opt => ({
    name: opt,
    投票数: currentPoll.votes[opt] || 0
  })) : [];

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(to bottom right, #dbeafe, #e0e7ff)', padding: '16px' }}>
      <div style={{ maxWidth: '1024px', margin: '0 auto' }}>
        <div style={{ background: 'white', borderRadius: '16px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div>
              <h1 style={{ fontSize: '28px', fontWeight: 'bold', color: '#1f2937' }}>📊 リアルタイムアンケート</h1>
              <p style={{ fontSize: '12px', color: '#10b981', marginTop: '4px' }}>複数質問対応版</p>
            </div>
            <button onClick={() => setShowAdmin(!showAdmin)} style={{ padding: '8px 16px', fontSize: '14px', background: '#e5e7eb', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>
              {showAdmin ? '投票画面' : '管理画面'}
            </button>
          </div>

          {!showAdmin ? (
            <>
              {currentPoll ? (
                <>
                  <div style={{ marginBottom: '32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                      <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#374151' }}>{currentPoll.question}</h2>
                      {currentPoll.is_active && <span style={{ background: '#10b981', color: 'white', fontSize: '12px', padding: '4px 8px', borderRadius: '4px' }}>アクティブ</span>}
                    </div>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', marginBottom: '32px' }}>
                      {currentPoll.options.map((option) => (
                        <button key={option} onClick={() => handleVote(option)} style={{ padding: '24px', fontSize: '18px', fontWeight: '500', borderRadius: '12px', border: 'none', cursor: 'pointer', background: 'linear-gradient(to right, #10b981, #059669)', color: 'white', transition: 'transform 0.2s' }}>
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                      <h3 style={{ fontSize: '20px', fontWeight: '600', color: '#374151' }}>リアルタイム結果</h3>
                      <span style={{ fontSize: '14px', color: '#6b7280' }}>総投票数: {totalVotes}</span>
                    </div>

                    {totalVotes > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height={300}>
                          <BarChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
                            <YAxis />
                            <Tooltip />
                            <Bar dataKey="投票数" radius={[8, 8, 0, 0]}>
                              {chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />)}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                        <div style={{ marginTop: '24px' }}>
                          {currentPoll.options.map((option, idx) => {
                            const count = currentPoll.votes[option] || 0;
                            const percentage = totalVotes > 0 ? (count / totalVotes * 100).toFixed(1) : 0;
                            return (
                              <div key={option} style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                                <span style={{ width: '128px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>{option}</span>
                                <div style={{ flex: 1, background: '#e5e7eb', borderRadius: '9999px', height: '32px', overflow: 'hidden' }}>
                                  <div style={{ height: '100%', borderRadius: '9999px', transition: 'width 0.5s', width: `${percentage}%`, backgroundColor: colors[idx % colors.length], display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '12px' }}>
                                    {percentage > 0 && <span style={{ color: 'white', fontSize: '14px', fontWeight: '600' }}>{percentage}%</span>}
                                  </div>
                                </div>
                                <span style={{ width: '48px', textAlign: 'right', fontSize: '14px', fontWeight: '600', color: '#4b5563' }}>{count}票</span>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <div style={{ textAlign: 'center', color: '#9ca3af', padding: '48px 0' }}>まだ投票がありません</div>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', color: '#9ca3af', padding: '48px 0' }}>
                  <p>アンケートがありません</p>
                  <p style={{ fontSize: '14px', marginTop: '8px' }}>管理画面から作成してください</p>
                </div>
              )}
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ background: '#f9fafb', padding: '24px', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>新しいアンケートを作成</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <input
                    type="text"
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    placeholder="質問を入力"
                    style={{ padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '14px' }}
                  />
                  {newOptions.map((opt, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const updated = [...newOptions];
                          updated[idx] = e.target.value;
                          setNewOptions(updated);
                        }}
                        placeholder={`選択肢${idx + 1}`}
                        style={{ flex: 1, padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '14px' }}
                      />
                      {idx > 1 && (
                        <button onClick={() => setNewOptions(newOptions.filter((_, i) => i !== idx))} style={{ padding: '8px 16px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>×</button>
                      )}
                    </div>
                  ))}
                  <button onClick={() => setNewOptions([...newOptions, ''])} style={{ padding: '8px', background: '#e5e7eb', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '14px' }}>+ 選択肢を追加</button>
                  <button onClick={createNewPoll} style={{ padding: '12px', background: '#10b981', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '16px', fontWeight: '500' }}>アンケートを作成</button>
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>アンケート一覧</h3>
                {polls.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {polls.map((poll) => (
                      <div key={poll.id} style={{ background: poll.is_active ? '#d1fae5' : '#f9fafb', padding: '16px', borderRadius: '8px', border: poll.id === currentPollId ? '2px solid #10b981' : '1px solid #e5e7eb' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '8px' }}>
                          <div style={{ flex: 1 }}>
                            <h4 style={{ fontWeight: '600', marginBottom: '4px' }}>{poll.question}</h4>
                            <p style={{ fontSize: '12px', color: '#6b7280' }}>選択肢: {poll.options.join(', ')}</p>
                            <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>投票数: {Object.values(poll.votes).reduce((sum, count) => sum + count, 0)}</p>
                          </div>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            {!poll.is_active && (
                              <button onClick={() => setActivePoll(poll.id)} style={{ padding: '4px 12px', background: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>アクティブ化</button>
                            )}
                            <button onClick={() => setCurrentPollId(poll.id)} style={{ padding: '4px 12px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>表示</button>
                            <button onClick={() => resetVotes(poll.id)} style={{ padding: '4px 12px', background: '#f59e0b', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>リセット</button>
                            <button onClick={() => deletePoll(poll.id)} style={{ padding: '4px 12px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>削除</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: '#9ca3af' }}>アンケートがありません</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}