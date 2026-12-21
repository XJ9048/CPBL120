// 所有畫面函式載入後才建立球隊選單及進入首頁。
$('club').innerHTML = keys.map(k => '<option value="' + k + '">' + year(k) + ' ' + clubName(k) + '</option>').join('');

$('club').onchange = () => {
    current = $('club').value;
    $('search').value = '';
    render();
};

$('search').oninput = list;

home();
